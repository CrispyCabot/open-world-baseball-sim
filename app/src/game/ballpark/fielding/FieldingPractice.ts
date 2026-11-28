import { DEFAULT_PLAYER_STATS, type PlayerStats, type ThrowMode } from '@owbs/shared';
import * as THREE from 'three';
import type { Avatar } from '../../Avatar.js';
import type { BallparkStep } from '../BallparkStep.js';
import type { BatPose } from '../BatPose.js';
import { MOUND, PITCHER, toWorld } from '../field.js';
import { flyBall } from '../flight.js';
import type { Pitch } from '../Pitch.js';
import { PITCH_STEP, pathAt, throwPitch } from '../pitching.js';
import type { BatterController } from './BatterController.js';
import { CoverBot } from './CoverBot.js';
import { runnersOn } from './drills.js';
import type { FieldingDrill } from './FieldingDrill.js';
import { BATTER_START, FieldingPlay, newFielder } from './FieldingPlay.js';
import { diveAmount, FieldingView, jumpAmount, throwPose } from './FieldingView.js';
import type { PitcherController } from './PitcherController.js';
import type { PlayerFielder } from './PlayerFielder.js';
import { SPOTS } from './positions.js';
import { PracticeBatterBot } from './PracticeBatterBot.js';
import { PracticePitcherBot } from './PracticePitcherBot.js';
import { RunnerBot } from './RunnerBot.js';
import { releasePoint } from './throws.js';
import type { ZoneSpec } from './ZoneSpec.js';

const READY_TIME = 1.4;
const WINDUP_TIME = 1.1;
const RELEASE_AT = 0.72;
const SWING_TIME = 0.3;
const CONTACT_AT = 0.4;
const STANCE_ANGLE = -1.9;
const MAX_PLAY = 12;
const BASE_NAMES = ['home', 'first', 'second', 'third', 'home'];
const RUNNER_NAMES = ['Batter', 'Runner from first', 'Runner from second', 'Runner from third'];
const FIRST_BASE_REACH = 1.1;
const SIGHT = 18;
const SIGHT_BEHIND = 3.4;
const SIGHT_SIDE = 0.5;
const SIGHT_HEIGHT = 2.2;
const RELEASE = new THREE.Vector3(0.35, PITCHER.y + 1.75, MOUND - 0.9);

type Phase = 'off' | 'ready' | 'windup' | 'pitch' | 'live' | 'result' | 'hold';

const lerp = THREE.MathUtils.lerp;

/** The batter's swing, timed so the bat comes through square as the pitch reaches the plate. */
function swingPose(p: number): BatPose {
  if (p <= 0) return { angle: STANCE_ANGLE, lift: 1 };
  if (p < CONTACT_AT) return { angle: lerp(STANCE_ANGLE, 0, p / CONTACT_AT), lift: lerp(1.15, 0.1, p / CONTACT_AT) };
  const after = Math.min(1, (p - CONTACT_AT) / (1 - CONTACT_AT));
  return { angle: lerp(0, 2.3, after), lift: lerp(0.1, 0.9, after) };
}

/**
 * Ground ball and fly ball practice: a bot pitcher and batter put the drill's ball in play toward the player,
 * bot runners and a bot first baseman play it out, and each attempt ends with a call. Attempts follow a fixed
 * sequence of hits and runners, so nothing depends on chance.
 */
export class FieldingPractice {
  readonly view = new FieldingView();
  call = '';
  callId = 0;
  ruling = '';
  rulingId = 0;
  /** Difficulty 1 to 100 per drill, set from the board. */
  readonly difficulty: Record<FieldingDrill['kind'], number> = { groundBalls: 25, flyBalls: 25 };
  /** The player's stats, for their fielder in each attempt; the bots play at the defaults. */
  stats: Readonly<PlayerStats> = DEFAULT_PLAYER_STATS;
  private mode: ThrowMode = 'manual';
  private drill: FieldingDrill | null = null;
  private controller: PlayerFielder | null = null;
  private readonly pitcher: PitcherController = new PracticePitcherBot();
  private batter: BatterController | null = null;
  private play: FieldingPlay | null = null;
  private phase: Phase = 'off';
  private attempt = 0;
  private clock = 0;
  private phaseAt = 0;
  private pitch: Pitch | null = null;
  private released = false;
  private turned = false;
  private zone: ZoneSpec | null = null;
  private readonly aimAt = new THREE.Vector3();
  private readonly aimFrom = new THREE.Vector3();

  setController(controller: PlayerFielder) {
    controller.mode = this.throwMode;
    this.controller = controller;
  }

  get throwMode(): ThrowMode {
    return this.mode;
  }

  set throwMode(mode: ThrowMode) {
    this.mode = mode;
    if (this.controller) this.controller.mode = mode;
  }

  get active(): boolean {
    return this.phase !== 'off';
  }

  get kind(): FieldingDrill['kind'] | null {
    return this.drill?.kind ?? null;
  }

  get onHold(): boolean {
    return this.phase === 'hold';
  }

  /** While an attempt runs the play moves the player's body; on hold they walk freely. */
  get drivesBody(): boolean {
    return this.active && this.phase !== 'hold' && this.controller !== null;
  }

  get aiming(): boolean {
    return this.drivesBody && !!this.controller?.aiming;
  }

  get ballName(): string {
    return this.drill?.ball ?? 'ball';
  }

  start(drill: FieldingDrill) {
    this.drill = drill;
    this.attempt = 0;
    this.view.setVisible(true);
    this.setUp();
  }

  stop() {
    this.phase = 'off';
    this.drill = null;
    this.play = null;
    this.view.clear();
    this.view.setVisible(false);
  }

  /** Starts the next attempt straight away. */
  next() {
    if (!this.drill) return;
    this.attempt++;
    this.setUp();
  }

  aim(dx: number, dy: number) {
    this.controller?.aim(dx, dy);
  }

  private enter(phase: Phase) {
    this.phase = phase;
    this.phaseAt = this.clock;
  }

  private say(text: string) {
    this.call = text;
    this.callId++;
  }

  private setUp() {
    const { drill } = this;
    if (!drill) return;
    const play = new FieldingPlay(runnersOn(this.attempt));
    const toHome = (spot: THREE.Vector3) => Math.atan2(-spot.x, -spot.z);
    if (this.controller) {
      this.controller.reset();
      play.addFielder(newFielder(drill.position, drill.spot, toHome(drill.spot), undefined, this.stats), this.controller);
    }
    for (const position of drill.bots) {
      const spot = SPOTS[position];
      const heading = position === 'catcher' ? 0 : toHome(spot);
      play.addFielder(newFielder(position, spot, heading, position === 'firstBase' ? FIRST_BASE_REACH : undefined), new CoverBot(position));
    }
    this.view.setFielders(drill.bots);
    play.driveRunners(() => new RunnerBot());
    this.play = play;
    this.batter = new PracticeBatterBot(drill, this.attempt, this.difficulty[drill.kind]);
    this.zone = null;
    this.pitch = null;
    this.released = false;
    this.turned = false;
    this.view.clear();
    this.enter('ready');
  }

  update(dt: number, avatar: Avatar, interact: boolean, moving: boolean): BallparkStep {
    this.clock += dt;
    const step: BallparkStep = { prompt: '', used: false, stance: null, body: null, view: null, cameraYaw: null };
    const { play, drill } = this;
    if (!this.drivesBody || !play || !drill) {
      avatar.diving(0);
      avatar.reaching(0);
      avatar.throwing(null);
      if (this.phase === 'hold' && play) this.view.draw(dt, play.state, null, drill?.position ?? '', avatar);
      return step;
    }
    const since = this.clock - this.phaseAt;
    let batting: BatPose | null = swingPose(-1);
    switch (this.phase) {
      case 'ready':
        this.view.pitcherPose(null);
        if (since >= READY_TIME) this.enter('windup');
        break;
      case 'windup': {
        const t = since / WINDUP_TIME;
        this.view.pitcherPose(Math.min(1, t));
        if (t >= RELEASE_AT) {
          const plan = this.pitcher.plan(play.state);
          const pitch = throwPitch(plan.kind, plan.fastball, RELEASE, plan.target);
          this.pitch = pitch;
          play.launch('pitch', pitch.path, PITCH_STEP, pitch.path.length);
          this.enter('pitch');
        }
        break;
      }
      case 'pitch': {
        const { pitch } = this;
        const throwT = RELEASE_AT + since / WINDUP_TIME;
        this.view.pitcherPose(throwT < 1 ? throwT : null);
        if (!pitch) break;
        batting = swingPose((since - (pitch.crossAt - SWING_TIME * CONTACT_AT)) / SWING_TIME);
        if (since >= pitch.crossAt) this.contact(play, pitch);
        break;
      }
      case 'live': {
        this.view.pitcherPose(null);
        const contactAt = play.state.contactAt ?? 0;
        batting = play.state.clock - contactAt < BATTER_START ? swingPose(1) : null;
        const { ball, zone } = play.state;
        const showing = this.zone && zone && ball.holder === null && !play.state.landed && play.state.clock - contactAt >= this.zone.delay;
        this.view.showZone(showing && zone ? zone.centre : null, zone?.radius);
        if (play.settled || play.state.clock - contactAt > MAX_PLAY) this.finish(play, drill);
        break;
      }
      case 'result':
        batting = null;
        if (!moving) this.released = true;
        if (interact) {
          step.used = true;
          this.next();
          return step;
        }
        if (moving && this.released) {
          play.state.ball.holder = null;
          play.state.ball.kind = null;
          this.enter('hold');
          avatar.diving(0);
          avatar.reaching(0);
          avatar.throwing(null);
          this.view.showSight(null, this.aimAt, null);
          this.view.showTargets([], null);
          this.view.draw(dt, play.state, null, drill.position, avatar);
          return step;
        }
        break;
    }

    if (this.phase === 'ready' || this.phase === 'windup' || this.phase === 'pitch' || this.phase === 'live' || this.phase === 'result') play.step(dt);
    const self = this.play?.fielder(drill.position);
    const state = this.play?.state;
    if (!self || !state || !this.play) return step;
    this.view.draw(dt, state, this.phase === 'result' ? null : batting, drill.position, avatar);
    avatar.diving(diveAmount(state, self));
    avatar.reaching(jumpAmount(state, self));
    avatar.throwing(throwPose(state, self));

    step.body = { position: toWorld(self.position), velocity: self.velocity.clone(), heading: self.heading };
    if (!this.turned) {
      this.turned = true;
      step.cameraYaw = Math.atan2(drill.spot.x, drill.spot.z);
    }
    const controller = this.controller;
    if (controller?.aiming) {
      this.aimThrow(step, controller, self.position, state);
    } else {
      this.view.showSight(null, this.aimAt, null);
      this.view.showTargets([], null);
      step.prompt = this.prompt(drill);
    }
    return step;
  }

  /** The camera behind the thrower looking along the throw, with the sight where the throw is heading, as aimed. */
  private aimThrow(step: BallparkStep, controller: PlayerFielder, from: THREE.Vector3, state: FieldingPlay['state']) {
    const direction = controller.direction();
    const release = releasePoint(from, direction, this.aimFrom);
    this.aimAt.copy(release).addScaledVector(direction, SIGHT);
    const flat = Math.hypot(direction.x, direction.z) || 1;
    const forward = new THREE.Vector3(direction.x / flat, 0, direction.z / flat);
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    step.view = {
      from: toWorld(from.clone().addScaledVector(forward, -SIGHT_BEHIND).addScaledVector(right, SIGHT_SIDE).setY(from.y + SIGHT_HEIGHT)),
      at: toWorld(this.aimAt),
    };
    step.cameraYaw = Math.atan2(-forward.x, -forward.z);
    if (controller.automatic) {
      this.view.showSight(from, this.aimAt, null);
      this.view.showTargets(
        state.fielders.filter((fielder) => fielder.id !== this.drill?.position),
        controller.pointed,
      );
      step.prompt = 'Point at a fielder with the mouse and left click to throw to them';
    } else {
      this.view.showSight(from, this.aimAt, controller.charge);
      this.view.showTargets([], null);
      step.prompt = 'Aim the throw with the mouse (up throws higher and further), hold left click for power, let go to throw';
    }
  }

  private prompt(drill: FieldingDrill): string {
    if (this.phase === 'result') return `E  Next ${drill.ball}, or walk off to pause`;
    return drill.kind === 'flyBalls'
      ? 'Fly ball practice: run under the ball to catch it, {dive} to dive, {jump} to jump (at the wall to rob a home run)'
      : 'Ground ball practice: get in front of the ball to field it, {dive} to dive, {jump} to jump for a line drive';
  }

  private contact(play: FieldingPlay, pitch: Pitch) {
    const ball = pathAt(pitch.path, pitch.crossAt, PITCH_STEP, new THREE.Vector3());
    const velocity = pathAt(pitch.path, pitch.crossAt + PITCH_STEP, PITCH_STEP, new THREE.Vector3()).sub(ball).divideScalar(PITCH_STEP);
    const batted = this.batter?.swing(play.state, ball, velocity);
    if (!batted) return;
    const result = flyBall(ball, batted.velocity, batted.spin);
    const { drill } = this;
    const zone = drill ? drill.zone(this.attempt, this.difficulty[drill.kind]) : null;
    const landing = result.path[result.landing];
    this.zone = zone && landing ? zone : null;
    play.hit(result, this.zone && landing ? { centre: landing.clone().setY(0), radius: this.zone.radius, reach: this.zone.reach } : null);
    this.enter('live');
  }

  private finish(play: FieldingPlay, drill: FieldingDrill) {
    const { state } = play;
    const batter = state.runners.find((runner) => runner.base === 0);
    const lines: string[] = [];
    if (state.caughtOnFly) {
      const caught = state.events.find((event) => event.kind === 'catch' && event.fly);
      if (state.hit === 'homeRun') lines.push('Robbed! Home run taken away at the wall. Batter out');
      else lines.push(caught?.diving ? 'Diving catch! Batter out' : caught?.jumping ? 'Leaping catch! Batter out' : 'Caught it. Batter out');
    } else if (state.homeRun) {
      lines.push('Home run over the wall');
    } else if (batter?.out) {
      const forced = state.events.find((event) => event.kind === 'out' && event.runner === 0);
      lines.push(`Out at first by ${(forced?.margin ?? 0).toFixed(2)} s`);
    } else if (drill.kind === 'flyBalls') {
      lines.push(state.zone ? 'No catch. Batter safe at first' : 'Base hit');
    } else {
      const fielded = state.events.some((event) => event.kind === 'catch' && !event.thrown && event.fielder === drill.position);
      const thrown = state.events.some((event) => event.kind === 'throw');
      const safe = state.events.find((event) => event.kind === 'safe' && event.runner === 0);
      const taken = state.events.find((event) => event.kind === 'catch' && event.thrown && event.fielder === 'firstBase');
      if (!fielded) lines.push('Through for a base hit');
      else if (!thrown) lines.push('Safe at first, no throw');
      else if (taken && safe) lines.push(`Safe at first, the throw was ${(taken.at - safe.at).toFixed(2)} s late`);
      else lines.push('Safe at first');
    }
    for (const event of state.events) {
      if (event.kind !== 'out' || event.runner === 0 || event.runner === undefined || event.base === undefined) continue;
      const how = event.doubledOff ? 'doubled off' : event.tag ? 'tagged out' : 'forced out';
      lines.push(`${RUNNER_NAMES[event.runner] ?? 'Runner'} ${how} at ${BASE_NAMES[event.base] ?? 'the bag'} by ${(event.margin ?? 0).toFixed(2)} s`);
    }
    if (state.runs > 0) lines.push(`${state.runs} run${state.runs > 1 ? 's' : ''} scored`);
    this.say(lines.join('. '));
    this.ruling = state.homeRun ? 'HOME RUN' : state.outs > 0 ? 'OUT' : 'SAFE';
    this.rulingId++;
    this.released = false;
    this.enter('result');
  }

  /** On hold, Use starts the next attempt from the player's spot. */
  resume() {
    if (this.phase === 'hold') this.next();
  }
}
