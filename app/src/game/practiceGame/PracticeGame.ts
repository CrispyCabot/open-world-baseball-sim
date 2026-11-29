import { DEFAULT_DIFFICULTY, DEFAULT_PLAYER_STATS, DEFAULT_STAT, type PlayerStats } from '@owbs/shared';
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { Avatar } from '../Avatar.js';
import type { SwingSnapshot } from '../batting/SwingSnapshot.js';
import type { ControlContext } from '../onFoot/ControlContext.js';
import { LEAP_HINT } from '../onFoot/leaps.js';
import { callPitch as callPitchSound, heard, playContact } from '../ballpark/ballSounds.js';
import type { BallparkStep } from '../ballpark/BallparkStep.js';
import { createBat, reshapeBat } from '../ballpark/bat.js';
import type { BatPose } from '../ballpark/BatPose.js';
import type { BattedBall } from '../ballpark/BattedBall.js';
import type { BatShape } from '../ballpark/BatShape.js';
import { crowdNoise } from '../ballpark/crowd/CrowdNoise.js';
import { chargeTime, planPitch } from '../ballpark/difficulty.js';
import { HOME, ON_DECK, STANCE, inBattersBox, toWorld } from '../ballpark/field.js';
import { catchZoneFor } from '../ballpark/fielding/CatchCircle.js';
import { bagPoint, firstBag } from '../ballpark/fielding/diamond.js';
import { flyBallZone } from '../ballpark/fielding/drills.js';
import type { FieldingPlay } from '../ballpark/fielding/FieldingPlay.js';
import { diveAmount, jumpAmount, throwPose } from '../ballpark/fielding/FieldingView.js';
import type { PlayerFielder } from '../ballpark/fielding/PlayerFielder.js';
import { throwCamera } from '../ballpark/fielding/throwCamera.js';
import { flyBall } from '../ballpark/flight.js';
import type { HitResult } from '../ballpark/HitResult.js';
import { homeBench } from '../ballpark/management/dugouts.js';
import type { Pitch } from '../ballpark/Pitch.js';
import type { PitchPlan } from '../ballpark/PitchPlan.js';
import { PITCH_STEP, crossing, pitchFromMound } from '../ballpark/pitching.js';
import { BatterBot } from '../ballpark/pitching/BatterBot.js';
import type { PitchingHud } from '../ballpark/pitching/PitchingHud.js';
import { pitcherView, swingPose } from '../ballpark/pitching/PitchingPractice.js';
import { PlayerPitcher } from '../ballpark/pitching/PlayerPitcher.js';
import { TargetView } from '../ballpark/pitching/TargetView.js';
import { PITCH_MENU } from '../ballpark/pitching/tuning.js';
import { PlayerAtBat, STANCE_PROMPT, holdStance } from '../ballpark/PlayerAtBat.js';
import type { SwingDecision } from '../ballpark/SwingDecision.js';
import type { BaseRunner } from './BaseRunner.js';
import { BoxMarker } from './BoxMarker.js';
import { Defence } from './Defence.js';
import type { GamePosition } from './GamePosition.js';
import { GameScore, PLAYER_TEAM, type PitchResult } from './GameScore.js';
import { batterOf } from './GameSim.js';
import { GameView } from './GameView.js';
import { BATTING_ORDER, POSITION_NAMES, SHORT_NAMES } from './lineup.js';
import { MoundFielder } from './MoundFielder.js';
import { judgePitch } from './judgePitch.js';
import { readOutcome } from './outcome.js';
import { PlayerRunner } from './PlayerRunner.js';
import type { PlayOutcome } from './PlayOutcome.js';
import type { PracticeGameHud } from './PracticeGameHud.js';
import { runningPrompt } from './runningPrompt.js';
import type { SeasonGameSetup } from './SeasonGameSetup.js';
import { castOf, playOver, setUpPlay, simulateHit, type Lineups } from './simulate.js';
import { gameSpot, moundLift } from './spots.js';
import type { TeamLine } from './TeamLine.js';

type Phase = 'off' | 'sim' | 'up' | 'ready' | 'set' | 'delivery' | 'windup' | 'pitch' | 'live' | 'after' | 'result' | 'hold' | 'over';
type Role = 'fielder' | 'pitcher' | 'batter' | 'runner' | 'watcher';

const READY_TIME = 0.8;
const WINDUP_TIME = 1.1;
const RELEASE_AT = 0.72;
const LOAD_POSE_TIME = 0.4;
const DELIVERY_TIME = 0.3;
const RELEASE_POSE = 0.72;
const SWING_TIME = 0.3;
const CONTACT_AT = 0.4;
const AFTER_PITCH = 0.9;
/** Seconds of real time each simulated plate appearance takes, so the calls can be read as they go by. */
const SIM_PACE = 0.5;
const MAX_PITCHES = 40;
const MPH = 2.23694;
const ORDINALS = ['1st', '2nd', '3rd', '4th'];
/** Bot batters facing a bot pitcher hit at this level, so simulated innings have some offence. */
const BOT_BATTING = 75;
/** The scoreboards show this many innings at most, the latest ones in extra innings. */
const SHOWN_INNINGS = 7;
/** Called up to bat, the player is offered the on-deck circle after this many seconds, or at once from this far away. */
export const ON_DECK_WAIT = 10;
export const ON_DECK_FAR = 25;
const UP_PROMPT = "You're up: walk to the batter's box";

/** The orbit's yaw that looks from behind the player at `from` (field space) toward first base. */
export function towardFirst(from: THREE.Vector3): number {
  const bag = firstBag(new THREE.Vector3());
  return Math.atan2(bag.x - from.x, bag.z - from.z) + Math.PI;
}

/**
 * A game at the ballpark: the player's team bats second with bots around them, against nine bots. Their own at-bats,
 * pitches and time on base are always played; the rest is played too with the entire game on, else simulated until a
 * ball in play would come to them, which is replayed for them to field. Every play waits for Use. A practice game is
 * three innings of standard bots; a season game is two rated teams over seven, handed back to the season at the end.
 */
export class PracticeGame {
  readonly group = new THREE.Group();
  call = '';
  callId = 0;
  ruling = '';
  rulingId = 0;
  stats: Readonly<PlayerStats> = DEFAULT_PLAYER_STATS;
  /** Play every pitch, not only the ones the player is in; set before the game starts. */
  entire = false;
  /** Where the player waits while their team bats, in field space; the park sets it from its dugouts. */
  bench = homeBench('sandlot', false);
  private batLevel = DEFAULT_DIFFICULTY;
  private pitchLevel = DEFAULT_DIFFICULTY;
  private fieldLevel = DEFAULT_DIFFICULTY;
  private readonly view = new GameView();
  private readonly atBat = new PlayerAtBat(() => chargeTime(this.batLevel));
  private readonly target = new TargetView();
  private readonly boxMarker = new BoxMarker();
  private readonly pitcher = new PlayerPitcher();
  private readonly bots = new BatterBot();
  private readonly playerBat = createBat();
  private fielder: PlayerFielder | null = null;
  private readonly runner = new PlayerRunner();
  private score = new GameScore();
  private season: SeasonGameSetup | null = null;
  private position: GamePosition = 'shortstop';
  private me: BaseRunner = { team: PLAYER_TEAM, slot: BATTING_ORDER.indexOf('shortstop') };
  private phase: Phase = 'off';
  private role: Role = 'watcher';
  private clock = 0;
  private phaseAt = 0;
  private loadAt = 0;
  private simAt = 0;
  private play: FieldingPlay | null = null;
  private cast: (BaseRunner | null)[] = [];
  /** The team in the field for the play on screen, which stays put after a third out flips the score. */
  private side = 0;
  private pitch: Pitch | null = null;
  private plan: PitchPlan | null = null;
  private decision: SwingDecision | null = null;
  private queued: { pitch: Pitch; decision: SwingDecision } | null = null;
  private pending: { ball: THREE.Vector3; contact: BattedBall } | null = null;
  private hit: HitResult | null = null;
  private swung = false;
  private judged = false;
  private released = false;
  private turned = false;
  private posed = false;
  /** The player just went to the bench, so the next free frame moves them to the dugout. */
  private benched = false;
  /** The player walked into the box for this plate appearance; until then their turn at bat waits in `up`. */
  private stepped = false;
  private upPrompt = UP_PROMPT;
  /** They walked out of the box between pitches, so walking back in counts only once they have left it. */
  private mustLeaveBox = false;
  /** The player just hit the ball, so the next free frame turns the camera toward first. */
  private outOfTheBox = false;
  private batterUp = '';
  private lastPlay = '';
  private readonly playAt = new THREE.Vector3();

  constructor() {
    this.group.position.copy(HOME);
    this.target.setVisible(false);
    this.group.add(this.view.group, this.atBat.group, this.target.group, this.boxMarker.group);
  }

  setController(controller: PlayerFielder) {
    this.fielder = controller;
  }

  get active(): boolean {
    return this.phase !== 'off';
  }

  get onHold(): boolean {
    return this.phase === 'hold';
  }

  get over(): boolean {
    return this.phase === 'over';
  }

  /** True while the game on is a season, playoff or scouted game rather than a practice game. */
  get seasonal(): boolean {
    return this.season !== null;
  }

  get kind(): SeasonGameSetup['kind'] | null {
    return this.season?.kind ?? null;
  }

  private get lineups(): Lineups {
    return this.season ? this.season.lineups : null;
  }

  private get contact(): boolean {
    return (this.play?.state.contactAt ?? null) !== null;
  }

  private get fielding(): boolean {
    return this.role === 'fielder' || this.role === 'pitcher';
  }

  /**
   * While the player is in a play the game moves their body; between games, on hold or watching they walk freely,
   * and so they do on the bases once the ball is hit, as a free runner.
   */
  get drivesBody(): boolean {
    if (this.phase === 'off' || this.phase === 'hold' || this.phase === 'up' || this.phase === 'over' || this.role === 'watcher') return false;
    if (this.onTheBases && this.contact) return false;
    if (this.phase === 'sim') return this.role === 'fielder';
    return !this.fielding || this.fielder !== null;
  }

  get batting(): boolean {
    return this.drivesBody && this.role === 'batter' && !this.contact;
  }

  get aiming(): boolean {
    if (!this.drivesBody) return false;
    if (this.batting) return true;
    if (this.role === 'pitcher' && !this.contact) return this.phase === 'set' || this.phase === 'ready';
    return this.fielding && this.contact && !!this.fielder?.aiming;
  }

  private get onTheBases(): boolean {
    return this.role === 'batter' || this.role === 'runner';
  }

  /** True while the player runs the bases on their own feet in a live play. */
  get running(): boolean {
    return this.onTheBases && this.contact && this.phase === 'live';
  }

  get context(): ControlContext | null {
    if (this.running) return 'baserunning';
    if (!this.drivesBody) return null;
    if (this.role === 'pitcher' && !this.contact) return 'pitching';
    if (this.fielding) return this.contact && this.fielder?.aiming ? 'throwing' : 'fielding';
    return this.batting ? 'batting' : 'baserunning';
  }

  get throwing(): boolean {
    return this.drivesBody && this.fielding && this.contact && !!this.fielder?.aiming;
  }

  get autoThrow(): boolean {
    return this.throwing && !!this.fielder?.automatic;
  }

  get charge(): number | null {
    return this.atBat.charge;
  }

  /** The player's last swing in this at-bat, for the same snapshot panel as batting practice. */
  get snapshot(): SwingSnapshot | null {
    return this.atBat.snapshot;
  }

  aim(dx: number, dy: number) {
    if (this.batting) this.atBat.aim(dx, dy);
    else if (this.role === 'pitcher' && !this.contact) this.pitcher.steer(dx, dy);
    else this.fielder?.aim(dx, dy);
  }

  /** On the mound, a number key picks the pitch; ignored once loading has begun. */
  pick(key: number): boolean {
    const choice = PITCH_MENU.find((entry) => entry.key === key);
    if (!choice || this.role !== 'pitcher' || !this.drivesBody || this.contact || this.pitcher.loadingPitch) return false;
    if (this.phase !== 'set' && this.phase !== 'ready') return false;
    this.pitcher.kind = choice.kind;
    return true;
  }

  /**
   * batLevel sets the bot pitchers and the player's bat; pitchLevel the bot batters and the player's pitching;
   * fieldLevel the catch circle round a fly's landing, as in fly ball practice.
   */
  start(position: GamePosition, batLevel: number, pitchLevel: number, fieldLevel: number, bat: BatShape, season: SeasonGameSetup | null = null) {
    this.season = season;
    this.position = position;
    this.me = { team: PLAYER_TEAM, slot: BATTING_ORDER.indexOf(position) };
    this.view.player = this.me;
    this.batLevel = batLevel;
    this.pitchLevel = pitchLevel;
    this.fieldLevel = fieldLevel;
    this.pitcher.difficulty = pitchLevel;
    this.pitcher.stats = this.stats;
    reshapeBat(this.playerBat, bat);
    this.atBat.setBat(bat);
    this.score = season ? new GameScore(season.scheduled, season.lastInning) : new GameScore();
    this.lastPlay = '';
    this.batterUp = '';
    this.queued = null;
    this.turned = false;
    this.benched = false;
    this.stepped = false;
    this.mustLeaveBox = false;
    this.view.setVisible(true);
    this.pitcher.reset(true);
    const playing = `You are playing ${POSITION_NAMES[position].toLowerCase()}${this.entire ? ', every pitch' : ''}`;
    const [away, home] = season?.lineups ?? [];
    this.say(season && away && home ? `${season.title}: ${away.name} at ${home.name}. Play ball! ${playing}` : `Play ball! ${playing}`);
    this.next();
  }

  /** Ends the game where it stands and shows the final score; a season game is simulated to the end instead. */
  end() {
    if (this.season) this.stop();
    else if (this.active && !this.over) this.finish();
  }

  /** Leaves the game; a season game not yet over goes back to the season, which simulates the rest. */
  stop() {
    const season = this.season;
    this.season = null;
    if (season && this.phase !== 'off') season.finish(this.score);
    this.phase = 'off';
    this.play = null;
    this.benched = false;
    this.stepped = false;
    this.boxMarker.update(0, false);
    this.view.setVisible(false);
    this.atBat.hide();
    this.atBat.snapshot = null;
    this.target.setVisible(false);
    this.playerBat.removeFromParent();
  }

  /** On hold, Use goes back to the game from where it stopped. */
  resume() {
    if (this.phase !== 'hold') return;
    this.pitcher.reset(true);
    this.turned = false;
    this.next();
  }

  private enter(phase: Phase) {
    this.phase = phase;
    this.phaseAt = this.clock;
    this.released = false;
  }

  private say(text: string) {
    this.call = text;
    this.callId++;
  }

  private rule(text: string) {
    this.ruling = text;
    this.rulingId++;
  }

  private roleNow(): Role {
    const { score } = this;
    if (score.fielding === PLAYER_TEAM) return this.position === 'pitcher' ? 'pitcher' : 'fielder';
    if (score.batter.slot === this.me.slot) return 'batter';
    return score.bases.some((runner) => runner?.team === PLAYER_TEAM && runner.slot === this.me.slot) ? 'runner' : 'watcher';
  }

  private liveFor(role: Role): boolean {
    return this.entire || role === 'batter' || role === 'pitcher' || role === 'runner';
  }

  /** The next pitch: played out when the player is in it, simulated otherwise, or the end of the game. */
  private next() {
    if (this.score.over) {
      this.finish();
      return;
    }
    const role = this.roleNow();
    if (role !== this.role) {
      this.turned = false;
      this.benched = role === 'watcher';
      this.stepped = false;
      if (role === 'batter') this.callUp();
    }
    this.role = role;
    if (role === 'batter' && !this.stepped) this.awaitBatter();
    else if (this.queued || this.liveFor(role)) this.setUp();
    else {
      this.play = null;
      this.enter('sim');
      this.simAt = this.clock + SIM_PACE;
    }
  }

  /** The player's turn at bat: the game waits, with the box lit, for them to walk into it as in batting practice. */
  private callUp() {
    this.mustLeaveBox = false;
    this.upPrompt = UP_PROMPT;
    this.say(`${UP_PROMPT}. Walking in starts your at-bat`);
    crowdNoise.walkUp();
  }

  private awaitBatter() {
    this.play = null;
    this.queued = null;
    this.enter('up');
  }

  /** Walking off between pitches steps out of the box; the at-bat goes on when they walk back in. */
  private stepOut() {
    this.stepped = false;
    this.mustLeaveBox = true;
    this.upPrompt = 'Step back into the box to bat. End the game at the board';
    this.awaitBatter();
  }

  /** After a foul the batter has run off, so they walk back in for the next pitch; still in the box, it goes on at once. */
  private walkBack() {
    this.stepped = false;
    this.mustLeaveBox = false;
    this.upPrompt = 'Foul ball: walk back into the box';
  }

  private setUp() {
    const mine = this.fielding && this.fielder ? this.fielder : null;
    mine?.reset();
    const controller = mine && this.role === 'pitcher' ? new MoundFielder(mine) : mine;
    const running = this.onTheBases ? this.runner : null;
    this.play = setUpPlay(this.score, new Defence(controller ? this.position : null), { position: this.position, controller, stats: this.stats, runner: this.me, running }, this.lineups);
    this.cast = castOf(this.score);
    this.side = this.score.fielding;
    this.pitch = null;
    this.plan = null;
    this.decision = null;
    this.pending = null;
    this.hit = null;
    this.swung = false;
    this.judged = false;
    this.atBat.reset();
    this.target.showMarker(null);
    this.atBat.clearMarker();
    this.meetBatter();
    this.enter('ready');
  }

  /**
   * A new batter comes up not knowing the pitcher yet. In a practice game they bat at the level of whoever pitches to
   * them; in a season game, at their own Batting.
   */
  private meetBatter() {
    const lineup = this.lineups?.[this.score.batting];
    const rated = lineup ? batterOf(lineup, this.score.batter.slot) : null;
    this.bots.difficulty = rated ? rated.batting : this.roleNow() === 'pitcher' ? this.pitchLevel : BOT_BATTING;
    this.bots.strength = rated ? rated.power : DEFAULT_STAT;
    const up = `${this.score.inning}${this.score.batting}${this.score.batter.slot}`;
    if (up === this.batterUp) return;
    this.batterUp = up;
    this.bots.meet();
  }

  /** The level a bot pitcher throws at: the batting difficulty in a practice game, their own Pitching in a season game. */
  private get botPitching(): number {
    return this.lineups?.[this.score.fielding]?.players.pitcher.pitching ?? this.batLevel;
  }

  private finish() {
    this.play = null;
    this.queued = null;
    this.season?.finish(this.score);
    this.enter('over');
    const line = `Final: ${this.score.finalLine}`;
    this.lastPlay = line;
    this.say(line);
    this.rule('FINAL');
  }

  /** at is the player's feet in field space, which a free runner follows; grounded is whether they stand on something. */
  update(dt: number, avatar: Avatar, at: THREE.Vector3, interact: boolean, moving: boolean, held: boolean, grounded: boolean): BallparkStep {
    const step: BallparkStep = { prompt: '', used: false, stance: null, body: null, view: null, cameraYaw: null, teleport: null };
    if (!this.active) return step;
    this.clock += dt;
    this.runner.at.copy(at);
    if (!moving) this.released = true;
    const since = this.clock - this.phaseAt;
    let botSwing: BatPose | null = swingPose(0);
    let pose: number | null = null;
    const wasLoading = this.pitcher.loadingPitch;
    if (this.role === 'pitcher') this.pitcher.update(dt, held, this.phase === 'set');
    if (this.pitcher.loadingPitch && !wasLoading) this.loadAt = this.clock;
    if (this.role !== 'batter') this.atBat.snapshot = null;
    const batPose = this.atBat.update(this.clock, this.batting, held, (at, aim, power) => this.tryContact(at, aim, power), this.batting && this.phase !== 'result');

    switch (this.phase) {
      case 'over':
        step.prompt = 'E  Leave the game';
        if (interact) {
          step.used = true;
          this.stop();
          return step;
        }
        break;
      case 'hold':
        break;
      case 'up':
        this.walkUp(step, at, interact, grounded, since);
        break;
      case 'sim':
        if (moving && this.released && this.drivesBody) this.enter('hold');
        else if (this.clock >= this.simAt) this.simulateBatter();
        break;
      case 'ready':
        if (moving && this.released && this.role === 'batter') this.stepOut();
        else if (moving && this.released && this.role === 'runner') this.enter('hold');
        else if (since >= READY_TIME) this.enter(this.role === 'pitcher' ? 'set' : 'windup');
        break;
      case 'set':
        pose = this.setPitch(moving);
        break;
      case 'delivery':
        pose = 0.55 + (0.45 * since) / DELIVERY_TIME;
        if (pose >= RELEASE_POSE && this.plan) {
          const { plan } = this;
          this.throwPitch(pitchFromMound(plan.kind, plan.fastball, plan.target, plan.spin), (pose - RELEASE_POSE) * (DELIVERY_TIME / 0.45));
        }
        break;
      case 'windup': {
        const t = since / WINDUP_TIME;
        this.view.pitcherPose(Math.min(1, t));
        if (t >= RELEASE_AT) {
          const plan = planPitch(this.botPitching);
          this.throwPitch(this.queued?.pitch ?? pitchFromMound(plan.kind, plan.fastball, plan.target, plan.spin), (t - RELEASE_AT) * WINDUP_TIME);
        }
        break;
      }
      case 'pitch':
        pose = this.flyPitch(since);
        botSwing = this.botSwing(since);
        break;
      case 'live':
        this.view.pitcherPose(null);
        this.followBall(dt);
        if (this.play && playOver(this.play, this.score.outs)) this.settle(readOutcome(this.play.state, this.hit, this.score.outs));
        break;
      case 'after':
        if (moving && this.released && this.drivesBody && this.role === 'batter' && !this.contact) this.stepOut();
        else if (moving && this.released && this.drivesBody && this.onTheBases) this.enter('hold');
        else if (since >= AFTER_PITCH) {
          if (this.role === 'batter' && this.contact) this.walkBack();
          this.next();
        }
        break;
      case 'result':
        step.prompt = 'E  Next play, or walk off to pause';
        if (interact) {
          step.used = true;
          this.rule('');
          this.next();
        } else if (moving && this.released && this.drivesBody) this.enter('hold');
        break;
    }
    if (this.phase !== 'pitch' && this.phase !== 'windup') this.view.pitcherPose(null);

    const play = this.play;
    const stepping = play && this.phase !== 'hold' && this.phase !== 'over' && this.phase !== 'sim';
    if (stepping) play.step(dt);
    if (this.contact || this.phase === 'live') botSwing = null;
    this.view.catcherHidden = this.batting;
    this.view.draw(dt, stepping ? play.state : null, stepping ? this.side : this.score.fielding, stepping ? this.cast : castOf(this.score), botSwing, avatar);
    this.showOverlays();
    this.boxMarker.update(dt, this.phase === 'up');
    if (!this.drivesBody) {
      this.unpose(avatar);
      if (this.benched) {
        this.benched = false;
        step.teleport = { spot: toWorld(this.bench.at), heading: this.bench.heading };
      }
      if (this.outOfTheBox) {
        this.outOfTheBox = false;
        step.cameraYaw = towardFirst(at);
      }
      return this.freePrompt(step);
    }
    this.posed = true;
    this.placeBody(step, avatar, pose, batPose);
    return step;
  }

  /**
   * Waiting for the player to bat: walking into the box steps in and sets the pitch up, and once they have waited long
   * enough or are far off, Use takes them to the on-deck circle and the wait starts again.
   */
  private walkUp(step: BallparkStep, at: THREE.Vector3, interact: boolean, grounded: boolean, since: number) {
    const inBox = inBattersBox(at);
    if (!inBox) this.mustLeaveBox = false;
    if (inBox && grounded && !this.mustLeaveBox) {
      this.stepped = true;
      this.setUp();
      return;
    }
    const far = Math.hypot(at.x - STANCE.x, at.z - STANCE.z) > ON_DECK_FAR;
    if (this.mustLeaveBox || (since < ON_DECK_WAIT && !far)) return;
    step.prompt = `E  Go to the on-deck circle. ${this.upPrompt}`;
    if (!interact) return;
    step.used = true;
    step.teleport = { spot: toWorld(ON_DECK), heading: Math.atan2(STANCE.x - ON_DECK.x, STANCE.z - ON_DECK.z) };
    this.phaseAt = this.clock;
  }

  /** The prompt and nothing else while the player walks freely: watching, on hold or after the final out. */
  private freePrompt(step: BallparkStep): BallparkStep {
    const mine = this.running ? this.myRunner() : undefined;
    if (mine && this.play) {
      step.prompt = runningPrompt(this.play.state, mine);
      return step;
    }
    if (this.phase === 'result' || this.phase === 'over' || step.prompt) return step;
    if (this.phase === 'up') {
      step.prompt = this.upPrompt;
      return step;
    }
    if (this.role === 'watcher' && this.phase !== 'hold') step.prompt = 'Your team is batting. End the game at the board';
    return step;
  }

  private unpose(avatar: Avatar) {
    this.playerBat.removeFromParent();
    if (!this.posed) return;
    this.posed = false;
    avatar.batting(null);
    avatar.diving(0);
    avatar.reaching(0);
    avatar.throwing(null);
    this.view.sight.clear();
  }

  /** The player on the mound before the pitch: loading, then the delivery once the pitch is let go. */
  private setPitch(moving: boolean): number | null {
    const { pitcher } = this;
    if (moving && this.released && !pitcher.loadingPitch) {
      this.enter('hold');
      return null;
    }
    const plan = pitcher.plan();
    if (plan) {
      this.plan = plan;
      this.enter('delivery');
      return 0.55;
    }
    return pitcher.loadingPitch ? 0.5 * Math.min(1, (this.clock - this.loadAt) / LOAD_POSE_TIME) : null;
  }

  private throwPitch(pitch: Pitch, late: number) {
    const { play } = this;
    if (!play) return;
    this.pitch = pitch;
    this.plan = null;
    this.decision = this.role === 'batter' ? null : (this.queued?.decision ?? this.bots.swing(this.score, pitch));
    this.queued = null;
    if (this.decision?.swing) audio.play('baseball.swing', { at: heard(STANCE), delay: Math.max(0, pitch.crossAt + this.decision.timing - SWING_TIME * CONTACT_AT - late) });
    play.launch('pitch', pitch.path, PITCH_STEP, pitch.path.length);
    play.state.ball.startAt -= late;
    this.enter('pitch');
    this.phaseAt -= late;
  }

  /** The pitch on its way; at the plate it is hit or called. Returns the player pitcher's follow-through. */
  private flyPitch(since: number): number | null {
    const { pitch } = this;
    if (!pitch) return null;
    if (this.role === 'batter') this.atBat.markPitch(pitch, since);
    if (!this.judged && (since >= pitch.crossAt || !Number.isFinite(pitch.crossAt))) {
      this.judged = true;
      if (this.role === 'pitcher') this.target.showMarker(pitch.marker);
      const batted = this.role === 'batter' ? this.pending : this.decision?.batted ? { ball: crossing(pitch).ball, contact: this.decision.batted } : null;
      if (batted && this.role !== 'batter') playContact(this.decision?.quality ?? 0.5, batted.contact, 1, batted.ball);
      if (batted) this.contactWith(batted.ball, batted.contact);
      else {
        const swung = this.role === 'batter' ? this.swung : !!this.decision?.swing;
        const home = this.score.batting === PLAYER_TEAM;
        const call = this.callPitch(pitch, swung);
        this.hearCall(call, swung, home);
        this.called(call);
      }
    }
    const follow = RELEASE_POSE + (0.45 * since) / DELIVERY_TIME;
    if (this.role !== 'pitcher') {
      const t = RELEASE_AT + since / WINDUP_TIME;
      this.view.pitcherPose(t < 1 ? t : null);
    }
    return this.role === 'pitcher' && follow < 1 ? follow : null;
  }

  private botSwing(since: number): BatPose {
    const { pitch, decision } = this;
    if (!pitch || !decision?.swing) return swingPose(0);
    return swingPose((since - (pitch.crossAt + decision.timing - SWING_TIME * CONTACT_AT)) / SWING_TIME);
  }

  /** squareAt is when the player's bat came through square; the ball at the contact plane decides the rest. */
  private tryContact(squareAt: number, aim: THREE.Vector2, power: number) {
    const { pitch } = this;
    if (this.phase !== 'pitch' || !pitch || this.pending) return;
    const met = this.atBat.meet(pitch, squareAt - (this.phaseAt + pitch.crossAt), aim, power, this.stats.strength);
    if (!met) return;
    this.swung = true;
    if (met.contact) this.pending = { ball: met.ball, contact: met.contact };
  }

  private contactWith(ball: THREE.Vector3, batted: BattedBall) {
    const result = flyBall(ball, batted.velocity, batted.spin);
    this.hit = result;
    this.playAt.copy(ball);
    if (this.role === 'pitcher' && !this.entire) {
      const sim = simulateHit(this.score, result, this.stats, this.me, 'pitcher', this.lineups);
      if (!sim.involved) {
        this.settle(sim.outcome);
        return;
      }
    }
    this.play?.hit(result, this.fielding && result.kind === 'fly' ? catchZoneFor(result, flyBallZone(this.fieldLevel)) : null);
    this.outOfTheBox = this.role === 'batter';
    this.enter('live');
  }

  private callPitch(pitch: Pitch, swung: boolean): { text: string; result: PitchResult; ended: 'none' | 'walk' | 'strikeout' } {
    const label = PITCH_MENU.find((entry) => entry.kind === pitch.kind)?.label.toLowerCase() ?? pitch.kind;
    const thrown = `${Math.round(pitch.speed * MPH)} mph ${label}`;
    const result = judgePitch(pitch, swung);
    const called = swung ? 'Swing and a miss' : result === 'hitByPitch' ? 'Hit by pitch' : result === 'strike' ? 'Called strike' : pitch.inDirt ? 'Ball in the dirt' : 'Ball';
    let text = `${called}, ${thrown}`;
    const team = this.score.batting;
    const runs = this.score.runs[team] ?? 0;
    const ended = this.withInning(() => this.score.pitch(result));
    const scored = (this.score.runs[team] ?? 0) > runs ? '. A run scores' : '';
    if (ended.value === 'walk') text += result === 'hitByPitch' ? `. Batter takes first${scored}` : `. Ball four${scored}`;
    else if (ended.value === 'strikeout') text += '. Strike three';
    else text += `. ${this.score.balls} and ${this.score.strikes}`;
    return { text: text + ended.note, result, ended: ended.value };
  }

  /** Runs a change to the score and says when it ended the half inning. */
  private withInning<T>(change: () => T): { value: T; note: string } {
    const { inning, top } = this.score;
    const value = change();
    if (this.score.over || (inning === this.score.inning && top === this.score.top)) return { value, note: '' };
    return { value, note: `. Three outs, ${this.score.top ? 'top' : 'bottom'} of the ${ORDINALS[this.score.inning - 1] ?? this.score.inning}` };
  }

  /** The umpire's call on a pitch shown live, and the crowd on a strikeout or a walk; home is whether the home team was batting. */
  private hearCall(call: { result: PitchResult; ended: 'none' | 'walk' | 'strikeout' }, swung: boolean, home: boolean) {
    if (call.ended === 'strikeout') {
      callPitchSound('strikeout');
      crowdNoise.react(home ? 'groan' : 'cheer', home ? 0.8 : 0.7);
      return;
    }
    if (call.result === 'hitByPitch') callPitchSound('hitByPitch');
    else if (call.result === 'ball') callPitchSound('ball');
    else if (call.result === 'strike' && !swung) callPitchSound('strike');
    if (call.ended === 'walk' && home) crowdNoise.react('cheer', 0.4);
  }

  private called(call: { text: string; result: PitchResult; ended: 'none' | 'walk' | 'strikeout' }) {
    this.say(call.text);
    this.lastPlay = call.text;
    if (call.ended === 'none') {
      this.enter('after');
      return;
    }
    this.rule(call.ended === 'strikeout' ? 'STRIKEOUT' : call.result === 'hitByPitch' ? 'HIT BY PITCH' : 'WALK');
    this.enter('result');
  }

  /** The ball in play is over: the score takes it and the call waits for the player, except a foul, which plays on. */
  private settle(outcome: PlayOutcome) {
    if (outcome.ruling === 'HOME RUN') crowdNoise.react(this.score.batting === PLAYER_TEAM ? 'roar' : 'groan', 1);
    const note = this.withInning(() => this.score.play(outcome)).note;
    const text = outcome.foul ? `Foul ball. ${this.score.balls} and ${this.score.strikes}` : outcome.call + note;
    this.say(text);
    this.lastPlay = text;
    if (outcome.foul) {
      this.enter('after');
      return;
    }
    this.rule(outcome.ruling);
    this.enter('result');
  }

  /**
   * One simulated plate appearance, pitch by pitch, unless the player is due in: their at-bat, their turn on the
   * mound, the entire game, or a ball in play that would come to their position, which is replayed for them.
   */
  private simulateBatter() {
    this.simAt = this.clock + SIM_PACE;
    for (let n = 0; n < MAX_PITCHES; n++) {
      const role = this.roleNow();
      if (this.score.over || role !== this.role || this.liveFor(role)) {
        this.next();
        return;
      }
      this.meetBatter();
      const plan = planPitch(this.botPitching);
      const pitch = pitchFromMound(plan.kind, plan.fastball, plan.target, plan.spin);
      const decision = this.bots.swing(this.score, pitch);
      if (decision.batted) {
        const result = flyBall(crossing(pitch).ball, decision.batted.velocity, decision.batted.spin);
        const sim = simulateHit(this.score, result, this.stats, this.me, role === 'fielder' ? this.position : null, this.lineups);
        if (sim.involved) {
          this.queued = { pitch, decision };
          this.setUp();
          return;
        }
        const note = this.withInning(() => this.score.play(sim.outcome)).note;
        if (sim.outcome.foul) continue;
        this.simCall(sim.outcome.call + note);
        return;
      }
      const call = this.callPitch(pitch, decision.swing);
      if (call.ended !== 'none') {
        this.simCall(call.text);
        return;
      }
    }
  }

  private simCall(text: string) {
    this.lastPlay = text;
    this.say(text);
  }

  /** The play camera eases after the ball. */
  private followBall(dt: number) {
    const ball = this.play?.state.ball.position;
    if (ball) this.playAt.lerp(ball, Math.min(1, dt * 6));
  }

  private showOverlays() {
    const mound = this.role === 'pitcher' && this.drivesBody && !this.contact && this.phase !== 'result';
    this.target.setVisible(mound);
    const { pitcher } = this;
    const showAim = this.phase === 'set' || this.phase === 'ready';
    this.target.show(mound && showAim ? pitcher.aim : null, pitcher.intended, pitcher.power, pitcher.powerFalling, pitcher.timeLeft);
  }

  /** Where the game holds the player this frame, the camera that goes with it, and the prompt. */
  private placeBody(step: BallparkStep, avatar: Avatar, pose: number | null, batPose: BatPose) {
    if (this.batting) {
      step.stance = holdStance(avatar, this.playerBat, batPose);
      if (this.phase !== 'result') step.prompt = STANCE_PROMPT;
      return;
    }
    this.playerBat.removeFromParent();
    avatar.batting(null);
    if (this.fielding) this.placeFielder(step, avatar, pose);
    else this.placeRunner(step);
  }

  private placeFielder(step: BallparkStep, avatar: Avatar, pose: number | null) {
    const play = this.play;
    const self = play?.fielder(this.position);
    const at = self ? self.position : gameSpot(this.position, new THREE.Vector3());
    const world = toWorld(at);
    world.y += moundLift(at.x, at.z);
    step.body = { position: world, velocity: self ? self.velocity.clone() : new THREE.Vector3(), heading: self ? self.heading : Math.atan2(-at.x, -at.z) };
    avatar.diving(play && self ? diveAmount(play.state, self) : 0);
    avatar.reaching(play && self ? jumpAmount(play.state, self) : 0);
    avatar.throwing(pose ?? (play && self ? throwPose(play.state, self) : null));
    if (!this.turned) {
      this.turned = true;
      step.cameraYaw = Math.atan2(at.x, at.z);
    }
    const onMound = this.role === 'pitcher' && !this.contact;
    if (onMound) step.view = pitcherView();
    if (this.phase === 'result') return;
    if (this.phase === 'sim') {
      step.prompt = 'Simulating until a play comes to you. Walk off to pause';
      return;
    }
    if (onMound) {
      if (this.phase === 'set') {
        step.prompt = this.pitcher.loadingPitch
          ? 'Steer back to your spot, let go to pitch'
          : 'Pick a pitch ({pick}) and aim with the mouse. Hold left click, steer back to your spot, let go to pitch';
      }
      return;
    }
    const { fielder } = this;
    if (fielder?.aiming && self && this.contact) {
      const camera = throwCamera(self.position, fielder.direction(), this.playAt);
      step.view = camera.view;
      step.cameraYaw = camera.cameraYaw;
      if (fielder.automatic) {
        this.view.sight.showSight(self.position, this.playAt, null);
        this.view.sight.showTargets(play?.state.fielders.filter((other) => other.id !== this.position) ?? [], fielder.pointed);
        step.prompt = 'Point at a fielder with the mouse and left click to throw to them';
      } else {
        this.view.sight.showSight(self.position, this.playAt, fielder.charge);
        this.view.sight.showTargets([], null);
        step.prompt = 'Aim the throw with the mouse (up throws higher and further), hold left click for power, let go to throw';
      }
      return;
    }
    this.view.sight.clear();
    if (this.contact) step.prompt = `Field it: ${LEAP_HINT}`;
  }

  private myRunner() {
    const base = this.cast.findIndex((who) => who?.team === this.me.team && who.slot === this.me.slot);
    return this.play?.state.runners.find((candidate) => candidate.base === base);
  }

  /** The player on base before the pitch, held at their lead; once the ball is hit they run on their own feet. */
  private placeRunner(step: BallparkStep) {
    const runner = this.myRunner();
    const base = this.cast.findIndex((who) => who?.team === this.me.team && who.slot === this.me.slot);
    const at = runner ? runner.position : bagPoint(Math.max(1, base), new THREE.Vector3());
    step.body = { position: toWorld(at), velocity: new THREE.Vector3(), heading: Math.atan2(-at.x, -at.z) };
  }

  hud(): PracticeGameHud | null {
    if (!this.active) return null;
    const { score } = this;
    const shown = Math.min(SHOWN_INNINGS, Math.max(score.scheduled, score.inning));
    const firstInning = Math.max(score.scheduled, score.inning) - shown + 1;
    const line = (team: number, name: string): TeamLine => ({
      name,
      innings: Array.from({ length: shown }, (_, n) => score.innings[team]?.[firstInning - 1 + n] ?? null),
      runs: score.runs[team] ?? 0,
      hits: score.hits[team] ?? 0,
      batting: !score.over && score.batting === team,
    });
    const up = score.batter;
    const mine = up.team === this.me.team && up.slot === this.me.slot;
    const where = BATTING_ORDER[up.slot];
    const [away, home] = this.season?.lineups ?? [];
    return {
      away: line(0, away?.short ?? 'VIS'),
      home: line(1, home?.short ?? 'YOU'),
      firstInning,
      inning: score.inning,
      top: score.top,
      balls: score.balls,
      strikes: score.strikes,
      outs: score.outs,
      bases: score.bases.map((runner) => runner !== null),
      position: SHORT_NAMES[this.position],
      batter: mine ? 'You' : `${up.team === PLAYER_TEAM ? 'Your' : (away?.short ?? 'Visitors')} #${up.slot + 1}${where ? ` ${SHORT_NAMES[where]}` : ''}`,
      entire: this.entire,
      lastPlay: this.lastPlay,
      final: this.over ? score.finalLine : null,
    };
  }

  /** The pitch picker while the player is on the mound, else null. */
  pitchingHud(): PitchingHud | null {
    if (this.role !== 'pitcher' || !this.drivesBody || this.contact || this.phase === 'sim') return null;
    const { score } = this;
    return {
      pitches: PITCH_MENU.map(({ key, kind, label, short }) => ({ key, label, short, selected: kind === this.pitcher.kind })),
      onMound: true,
      balls: score.balls,
      strikes: score.strikes,
      outs: score.outs,
      inning: score.inning,
      batters: 0,
      strikeouts: 0,
      walks: 0,
      hits: 0,
      homeRuns: 0,
      pitchCount: 0,
    };
  }
}
