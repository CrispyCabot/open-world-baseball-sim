import { DEFAULT_DIFFICULTY, MAX_DIFFICULTY, MIN_DIFFICULTY, type PlayerStats } from '@owbs/shared';
import * as THREE from 'three';
import { createBall } from '../ballMesh.js';
import { audio } from '../../audio/audio.js';
import { Avatar } from '../../Avatar.js';
import type { AvatarLook } from '../../AvatarLook.js';
import type { CameraView } from '../../CameraView.js';
import { UMPIRE, callPitch as callPitchSound, heard, playContact } from '../ballSounds.js';
import type { BallparkStep } from '../BallparkStep.js';
import { createBat } from '../bat.js';
import type { BatPose } from '../BatPose.js';
import type { Count } from '../Count.js';
import { CONTACT_Z, HOME, INFIELD_SCALE, MOUND, PITCHER, STANCE, toWorld } from '../field.js';
import type { BatterController } from '../fielding/BatterController.js';
import { basePoint } from '../fielding/diamond.js';
import type { PitcherController } from '../fielding/PitcherController.js';
import { BALL_RADIUS, PATH_STEP, flyBall } from '../flight.js';
import type { HitResult } from '../HitResult.js';
import { PathSounds } from '../PathSounds.js';
import type { Pitch } from '../Pitch.js';
import type { PitchPlan } from '../PitchPlan.js';
import { PITCH_STEP, crossing, pathAt, pitchFromMound } from '../pitching.js';
import { PitchSounds } from '../PitchSounds.js';
import type { SwingDecision } from '../SwingDecision.js';
import { ZONE } from '../zone.js';
import type { BattedOutcome } from './BattedOutcome.js';
import { BatterBot } from './BatterBot.js';
import { judgeBattedBall } from './defence.js';
import type { PitchingHud } from './PitchingHud.js';
import { PlayerPitcher } from './PlayerPitcher.js';
import { TargetView } from './TargetView.js';
import { PITCH_MENU } from './tuning.js';

type Phase = 'off' | 'set' | 'delivery' | 'pitch' | 'live' | 'result' | 'hold';

const LOAD_POSE_TIME = 0.4;
const DELIVERY_TIME = 0.3;
const RELEASE_POSE = 0.72;
const SWING_TIME = 0.3;
const CONTACT_AT = 0.4;
const STANCE_ANGLE = -1.9;
const CATCHER = new THREE.Vector3(0, 0, -1.05);
const CAUGHT_Z = -0.75;
const AFTER_PITCH = 0.7;
const AFTER_PLAY = 1.6;
const RESULT_TIME = 0.9;
const MAX_LIVE = 7;
const RUN_SPEED = 7;
const MPH = 2.23694;
const HIT_BY_PITCH_X = 0.62;
const PITCHER_VIEW_BEHIND = 6.5;
const PITCHER_VIEW_FOV = 16;
const ZONE_AIM = new THREE.Vector3(0, (ZONE.bottom + ZONE.top) / 2, CONTACT_Z);
const PLAY_VIEW_FROM = new THREE.Vector3(0, 7.5, -10);
const PLAY_FOV = 45;
const LINEUP: AvatarLook[] = [
  { skin: '#8d5a3b', shirt: '#a8323a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#1b1410' },
  { skin: '#e0b58f', shirt: '#a8323a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#6b4a2b' },
  { skin: '#5e3b27', shirt: '#a8323a', pants: '#d9d4c7', shoes: '#1d1f22', hair: '#111111' },
];
const CATCHER_LOOK: AvatarLook = { skin: '#c58c63', shirt: '#26282b', pants: '#9aa0a6', shoes: '#26282b', hair: '#2a1d14' };
const COUNT_WORDS = ['', 'one', 'two', 'three'];

const lerp = THREE.MathUtils.lerp;

export function swingPose(p: number): BatPose {
  if (p <= 0) return { angle: STANCE_ANGLE, lift: 1 };
  if (p < CONTACT_AT) return { angle: lerp(STANCE_ANGLE, 0, p / CONTACT_AT), lift: lerp(1.15, 0.1, p / CONTACT_AT) };
  const after = Math.min(1, (p - CONTACT_AT) / (1 - CONTACT_AT));
  return { angle: lerp(0, 2.3, after), lift: lerp(0.1, 0.9, after) };
}

function viewFrom(mound: number): THREE.Vector3 {
  return new THREE.Vector3(-0.75, 3.3, mound + PITCHER_VIEW_BEHIND);
}

/** From behind the mound in use, the field of view narrowed or widened so the plate looks the same size on every infield. */
export function pitcherView(): CameraView {
  const from = viewFrom(MOUND);
  const regulation = viewFrom(MOUND / INFIELD_SCALE).distanceTo(ZONE_AIM);
  const half = Math.atan((Math.tan(THREE.MathUtils.degToRad(PITCHER_VIEW_FOV / 2)) * regulation) / from.distanceTo(ZONE_AIM));
  return { from: toWorld(from), at: toWorld(ZONE_AIM), fov: THREE.MathUtils.radToDeg(2 * half) };
}

function ballMesh(): THREE.Object3D {
  const ball = createBall();
  return ball;
}

/**
 * The player pitches from the mound to a bot batter, with a bot catcher behind the plate and an imagined defence
 * behind the mound. Pitches go through a PitcherController and the batter through a BatterController, so either side
 * can be a bot or the player. Keeps the count, the outs and the pitching line. Lives in field space.
 */
export class PitchingPractice {
  readonly group = new THREE.Group();
  call = '';
  callId = 0;
  ruling = '';
  rulingId = 0;
  private level = DEFAULT_DIFFICULTY;
  private readonly player = new PlayerPitcher();
  private readonly bot = new BatterBot();
  private readonly pitcher: PitcherController = this.player;
  private readonly batter: BatterController = this.bot;
  private readonly target = new TargetView();
  private readonly lineup = LINEUP.map((look) => new Avatar(look));
  private readonly catcher = new Avatar(CATCHER_LOOK);
  private readonly bat = createBat();
  private readonly ball = ballMesh();
  private readonly batted = ballMesh();
  private readonly trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#f2c14e', fog: false }));
  private readonly ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.15, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#f2c14e', fog: false, side: THREE.DoubleSide }),
  );
  private phase: Phase = 'off';
  private clock = 0;
  private phaseAt = 0;
  private loadAt = 0;
  private plan: PitchPlan | null = null;
  private pitch: Pitch | null = null;
  private decision: SwingDecision | null = null;
  private hit: HitResult | null = null;
  private outcome: BattedOutcome | null = null;
  private judged = false;
  private batterDone = false;
  private up = 0;
  private released = false;
  private turned = false;
  private readonly runner = new THREE.Vector3();
  private readonly count: Count = { balls: 0, strikes: 0, outs: 0 };
  private readonly line = { inning: 1, batters: 0, strikeouts: 0, walks: 0, hits: 0, homeRuns: 0, pitchCount: 0 };
  private readonly playAt = new THREE.Vector3();
  private readonly pitchSounds = new PitchSounds();
  private readonly flightSounds = new PathSounds();

  constructor() {
    this.group.position.copy(HOME);
    this.catcher.root.position.copy(CATCHER);
    for (const avatar of this.lineup) {
      avatar.root.position.copy(STANCE);
      avatar.root.rotation.y = -Math.PI / 2;
    }
    this.trail.frustumCulled = false;
    this.group.add(this.catcher.root, ...this.lineup.map((avatar) => avatar.root), this.ball, this.batted, this.trail, this.ring, this.target.group);
    this.group.visible = false;
  }

  set stats(stats: Readonly<PlayerStats>) {
    this.player.stats = stats;
  }

  get difficulty(): number {
    return this.level;
  }

  set difficulty(value: number) {
    this.level = THREE.MathUtils.clamp(Math.round(value), MIN_DIFFICULTY, MAX_DIFFICULTY);
    this.player.difficulty = this.level;
    this.bot.difficulty = this.level;
  }

  get active(): boolean {
    return this.phase !== 'off';
  }

  get onHold(): boolean {
    return this.phase === 'hold';
  }

  /** On the mound the practice moves the player's body and screen movement steers the aim. */
  get drivesBody(): boolean {
    return this.active && this.phase !== 'hold';
  }

  get aiming(): boolean {
    return this.drivesBody;
  }

  aim(dx: number, dy: number) {
    this.player.steer(dx, dy);
  }

  /** Picks the pitch by its number key; ignored once loading has begun. */
  pick(key: number): boolean {
    const choice = PITCH_MENU.find((entry) => entry.key === key);
    if (!choice || !this.drivesBody || this.player.loadingPitch || this.phase === 'delivery') return false;
    this.player.kind = choice.kind;
    return true;
  }

  hud(): PitchingHud | null {
    if (!this.active) return null;
    return {
      pitches: PITCH_MENU.map(({ key, kind, label, short }) => ({ key, label, short, selected: kind === this.player.kind })),
      onMound: this.drivesBody,
      ...this.count,
      ...this.line,
    };
  }

  start() {
    Object.assign(this.count, { balls: 0, strikes: 0, outs: 0 });
    Object.assign(this.line, { inning: 1, batters: 0, strikeouts: 0, walks: 0, hits: 0, homeRuns: 0, pitchCount: 0 });
    this.up = 0;
    this.bot.meet();
    this.group.visible = true;
    this.turned = false;
    this.resume();
  }

  stop() {
    this.phase = 'off';
    this.group.visible = false;
    this.clearPlay();
    this.group.add(this.ball);
  }

  /** Back on the mound after stepping off. */
  resume() {
    this.clearPlay();
    this.player.reset(true);
    this.released = false;
    this.enter('set');
  }

  private clearPlay() {
    this.pitch = null;
    this.plan = null;
    this.decision = null;
    this.hit = null;
    this.outcome = null;
    this.batted.visible = false;
    this.trail.visible = false;
    this.ring.visible = false;
    this.target.showMarker(null);
  }

  private enter(phase: Phase) {
    this.phase = phase;
    this.phaseAt = this.clock;
  }

  private say(text: string) {
    this.call = text;
    this.callId++;
  }

  private rule(text: string) {
    this.ruling = text;
    this.rulingId++;
  }

  /** held is the pitch button (left click or Pitch); interact is this frame's Use press, which skips a play out to the next pitch. */
  update(dt: number, avatar: Avatar, interact: boolean, moving: boolean, held: boolean): BallparkStep {
    const step: BallparkStep = { prompt: '', used: false, stance: null, body: null, view: null, cameraYaw: null, teleport: null };
    if (!this.active) return step;
    this.clock += dt;
    if (this.phase !== 'hold') step.used = interact;
    if (interact && this.skippable) this.skip();
    this.drawFigures(dt);
    this.updateBatted();
    if (this.phase === 'hold') {
      this.target.setVisible(false);
      if (this.ball.parent !== this.group) this.group.add(this.ball);
      this.ball.visible = false;
      avatar.throwing(null);
      return step;
    }

    const since = this.clock - this.phaseAt;
    let pose: number | null = null;
    const wasLoading = this.player.loadingPitch;
    this.player.update(dt, held, this.phase === 'set');
    switch (this.phase) {
      case 'set': {
        if (this.player.loadingPitch && !wasLoading) {
          this.loadAt = this.clock;
          this.target.showMarker(null);
        }
        if (this.player.loadingPitch) pose = 0.5 * Math.min(1, (this.clock - this.loadAt) / LOAD_POSE_TIME);
        if (!moving) this.released = true;
        if (moving && this.released && !this.player.loadingPitch) {
          this.enter('hold');
          avatar.throwing(null);
          return step;
        }
        const plan = this.pitcher.plan(this.count);
        if (plan) {
          this.plan = plan;
          this.enter('delivery');
        }
        break;
      }
      case 'delivery': {
        pose = 0.55 + (0.45 * since) / DELIVERY_TIME;
        if (pose >= RELEASE_POSE && this.plan) this.throwPlan(this.plan, (pose - RELEASE_POSE) * (DELIVERY_TIME / 0.45));
        break;
      }
      case 'pitch':
        pose = this.playPitch(since);
        break;
      case 'live':
        this.playLive(since);
        break;
      case 'result':
        if (since >= RESULT_TIME) this.nextPitch();
        break;
    }
    avatar.throwing(pose);
    this.placeBall(avatar);

    const live = this.phase === 'live';
    this.target.setVisible(!live);
    const loading = this.player.loadingPitch;
    const showAim = this.phase === 'set' || this.phase === 'result';
    this.target.show(showAim ? this.player.aim : null, this.player.intended, this.player.power, this.player.powerFalling, this.player.timeLeft);

    step.body = { position: toWorld(PITCHER), velocity: new THREE.Vector3(), heading: Math.PI };
    if (!this.turned) {
      this.turned = true;
      step.cameraYaw = 0;
    }
    step.view = live
      ? { from: toWorld(PLAY_VIEW_FROM), at: toWorld(this.playAt), fov: PLAY_FOV }
      : pitcherView();
    if (this.skippable) step.prompt = 'E  Skip';
    else if (this.phase === 'set') {
      step.prompt = loading
        ? 'Steer back to your spot, let go to pitch'
        : 'Pick a pitch ({pick}) and aim with the mouse. Hold left click, steer back to your spot, let go to pitch';
    }
    return step;
  }

  /** The ball sits in the pitching hand until release, then flies on its own. */
  private placeBall(avatar: Avatar) {
    const inHand = this.phase === 'set' || this.phase === 'delivery' || this.phase === 'result';
    if (inHand) {
      if (this.ball.parent !== avatar.hand) avatar.hand.add(this.ball);
      this.ball.position.set(0, 0, 0);
      this.ball.visible = this.phase !== 'result';
    } else if (this.ball.parent !== this.group) this.group.add(this.ball);
  }

  private throwPlan(plan: PitchPlan, late: number) {
    const pitch = pitchFromMound(plan.kind, plan.fastball, plan.target, plan.spin);
    this.pitch = pitch;
    this.plan = null;
    this.decision = this.batter.swing(this.count, pitch);
    if (this.decision.swing) audio.play('baseball.swing', { at: heard(STANCE), delay: Math.max(0, pitch.crossAt + this.decision.timing - SWING_TIME * CONTACT_AT - late) });
    this.hit = null;
    this.outcome = null;
    this.judged = false;
    this.line.pitchCount++;
    this.group.add(this.ball);
    this.ball.visible = true;
    this.enter('pitch');
    this.phaseAt -= late;
  }

  private playPitch(since: number): number | null {
    const { pitch, decision } = this;
    if (!pitch || !decision) {
      this.enter('result');
      return null;
    }
    pathAt(pitch.path, since, PITCH_STEP, this.ball.position);
    this.pitchSounds.follow(pitch.path, PITCH_STEP, decision.batted ? Math.min(since, pitch.crossAt) : since, CAUGHT_Z);
    if (this.ball.position.z < CAUGHT_Z) this.ball.visible = false;
    const crossed = since >= pitch.crossAt || !Number.isFinite(pitch.crossAt);
    if (crossed && !this.judged) {
      this.judged = true;
      this.target.showMarker(pitch.marker);
      if (decision.batted) {
        this.contact(pitch, decision);
        return null;
      }
      this.callPitch(pitch, decision);
    }
    if (crossed && since >= Math.min(pitch.crossAt, (pitch.path.length - 1) * PITCH_STEP) + AFTER_PITCH) this.enter('result');
    const pose = RELEASE_POSE + (0.45 * since) / DELIVERY_TIME;
    return pose < 1 ? pose : null;
  }

  private contact(pitch: Pitch, decision: SwingDecision) {
    if (!decision.batted) return;
    const { ball } = crossing(pitch);
    playContact(decision.quality ?? 0.5, decision.batted, 1, ball);
    const result = flyBall(ball, decision.batted.velocity, decision.batted.spin);
    this.hit = result;
    this.outcome = judgeBattedBall(result);
    this.ball.visible = false;
    this.batted.visible = true;
    this.batted.position.copy(ball);
    this.playAt.copy(ball);
    const points = result.path.slice(0, result.landing + 1);
    this.trail.geometry.dispose();
    this.trail.geometry = new THREE.BufferGeometry().setFromPoints(points);
    this.trail.visible = true;
    const landing = result.path[result.landing];
    this.ring.visible = !!landing && result.kind !== 'foul';
    if (landing) this.ring.position.set(landing.x, 0.04, landing.z);
    this.runner.copy(STANCE);
    this.judged = false;
    this.enter('live');
  }

  private playLive(since: number) {
    const { hit, outcome } = this;
    if (!hit || !outcome) {
      this.enter('result');
      return;
    }
    const at = hit.path[Math.min(hit.path.length - 1, Math.floor(since / PATH_STEP))];
    if (at) this.playAt.lerp(at, 0.25);
    this.flightSounds.follow(hit.path, PATH_STEP, since);
    if (!this.judged && since >= outcome.at) {
      this.judged = true;
      this.record(outcome);
    }
    if (this.judged && since >= Math.min(outcome.at + AFTER_PLAY, MAX_LIVE)) this.enter('result');
  }

  private updateBatted() {
    const { hit } = this;
    if (!hit || this.phase !== 'live') {
      if (this.phase !== 'live') {
        this.batted.visible = false;
        this.trail.visible = false;
        this.ring.visible = false;
      }
      return;
    }
    const at = hit.path[Math.min(hit.path.length - 1, Math.floor((this.clock - this.phaseAt) / PATH_STEP))];
    if (at) this.batted.position.copy(at);
  }

  private thrown(pitch: Pitch): string {
    const label = PITCH_MENU.find((entry) => entry.kind === pitch.kind)?.label.toLowerCase() ?? pitch.kind;
    return `${Math.round(pitch.speed * MPH)} mph ${label}`;
  }

  private callPitch(pitch: Pitch, decision: SwingDecision) {
    const thrown = this.thrown(pitch);
    const { marker } = pitch;
    if (decision.swing) this.strike(`Swing and a miss, ${thrown}`, 'swinging');
    else if (marker.x > HIT_BY_PITCH_X && marker.y > 0.2 && marker.y < 1.75 && !pitch.inDirt) {
      this.say(`Hit by pitch, ${thrown}. Batter takes first`);
      callPitchSound('hitByPitch');
      this.line.walks++;
      this.rule('HIT BY PITCH');
      this.endBatter(false);
    } else if (pitch.call.strike) this.strike(`Called strike, ${thrown}`, 'looking');
    else {
      this.count.balls++;
      callPitchSound('ball');
      if (this.count.balls >= 4) {
        this.say(`Ball four, ${thrown}. Walk`);
        this.line.walks++;
        this.rule('WALK');
        this.endBatter(false);
      } else this.say(`${pitch.inDirt ? 'Ball in the dirt' : `Ball ${COUNT_WORDS[this.count.balls]}`}, ${thrown}`);
    }
  }

  private strike(text: string, how: 'swinging' | 'looking') {
    this.count.strikes++;
    if (this.count.strikes < 3) {
      if (how === 'looking') callPitchSound('strike');
      this.say(`${text}. Strike ${COUNT_WORDS[this.count.strikes]}`);
      return;
    }
    callPitchSound('strikeout');
    this.say(`${text}. Strike three ${how}`);
    this.line.strikeouts++;
    this.rule('STRIKEOUT');
    this.endBatter(true);
  }

  private record(outcome: BattedOutcome) {
    const exit = this.hit ? `, ${Math.round(this.hit.exitSpeed * MPH)} mph off the bat` : '';
    switch (outcome.kind) {
      case 'foul':
        if (this.count.strikes < 2) this.count.strikes++;
        this.say(`Foul ball. ${this.count.balls} and ${this.count.strikes}`);
        return;
      case 'out':
        audio.play('baseball.ump.out', { at: heard(UMPIRE) });
        this.say(`${outcome.call}${exit}`);
        this.rule('OUT');
        this.endBatter(true);
        return;
      default:
        this.say(`${outcome.call}${exit}`);
        this.line.hits++;
        if (outcome.kind === 'homeRun') this.line.homeRuns++;
        this.rule(outcome.kind === 'homeRun' ? 'HOME RUN' : 'HIT');
        this.endBatter(false);
    }
  }

  /** The batter's turn is over; the count resets and the next one comes up once the call has been read. */
  private endBatter(out: boolean) {
    this.line.batters++;
    if (out) this.count.outs++;
    this.batterDone = true;
  }

  private get skippable(): boolean {
    return this.phase === 'pitch' || this.phase === 'live' || this.phase === 'result';
  }

  /** Settles the pitch or batted ball now from its worked-out result, clears the banner and readies the next pitch. */
  private skip() {
    const { pitch, decision } = this;
    if (this.phase === 'pitch' && !this.judged && pitch && decision) {
      this.judged = true;
      if (decision.batted) this.contact(pitch, decision);
      else this.callPitch(pitch, decision);
    }
    if (this.phase === 'live' && !this.judged && this.outcome) {
      this.judged = true;
      this.record(this.outcome);
    }
    this.rule('');
    this.nextPitch();
  }

  private nextPitch() {
    if (this.batterDone) {
      this.batterDone = false;
      this.count.balls = 0;
      this.count.strikes = 0;
      if (this.count.outs >= 3) {
        this.count.outs = 0;
        this.line.inning++;
        this.say(`Three outs. Inning ${this.line.inning}`);
      }
      this.up = (this.up + 1) % this.lineup.length;
      this.bot.meet();
    }
    this.clearPlay();
    this.enter('set');
  }

  /** The batter in the box swings as decided and runs on a fair ball; the catcher stays down behind the plate. */
  private drawFigures(dt: number) {
    this.catcher.update(dt, 0, true, false);
    this.lineup.forEach((avatar, index) => (avatar.root.visible = index === this.up));
    const batter = this.lineup[this.up];
    if (!batter) return;
    const since = this.clock - this.phaseAt;
    const running = this.phase === 'live' && this.hit !== null && this.outcome?.kind !== 'foul' && !(this.outcome?.kind === 'out' && this.judged);
    if (running) {
      const first = basePoint(1);
      const toFirst = first.clone().sub(this.runner);
      const step = Math.min(toFirst.length(), RUN_SPEED * dt);
      if (step > 0) this.runner.addScaledVector(toFirst.normalize(), step);
      batter.batting(null);
      batter.root.position.copy(this.runner);
      batter.root.rotation.y = Math.atan2(toFirst.x, toFirst.z);
      batter.update(dt, step > 0 ? RUN_SPEED : 0, false, false);
      return;
    }
    if (this.bat.parent !== batter.grip) {
      batter.grip.add(this.bat);
      this.bat.position.set(0, 0, 0);
      this.bat.rotation.set(0, 0, 0);
    }
    const { pitch, decision } = this;
    let pose: BatPose = swingPose(0);
    if (this.phase === 'pitch' && pitch && decision?.swing) {
      pose = swingPose((since - (pitch.crossAt + decision.timing - SWING_TIME * CONTACT_AT)) / SWING_TIME);
    } else if (this.phase === 'live') pose = swingPose(1);
    batter.batting(pose);
    batter.root.position.copy(STANCE);
    batter.root.rotation.y = -Math.PI / 2;
    batter.update(dt, 0, false, false);
  }
}
