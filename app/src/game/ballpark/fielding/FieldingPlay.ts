import { DEFAULT_PLAYER_STATS, DEFAULT_STAT, type PlayerStats } from '@owbs/shared';
import * as THREE from 'three';
import { SPRINT_SPEED, WALK_SPEED } from '../../Player.js';
import { JUMP_LIFT, diveVelocity, diving, gettingUp, jumping, leapHeight, newLeaps, settleLeaps, startDive, startJump } from '../../onFoot/leaps.js';
import { runSpeedFactor } from '../../stats/effects.js';
import { BASE_PATH, BACKSTOP_Z, FENCE_HEIGHT, fenceReach } from '../field.js';
import { GRAVITY, PATH_STEP, flyBall } from '../flight.js';
import type { HitResult } from '../HitResult.js';
import type { BallKind } from './BallState.js';
import type { CatchZone } from './CatchZone.js';
import { BAG_REACH, TOUCH_REACH, alongBases, bagPoint, basePoint, basesRound, toBag, touchPoint } from './diamond.js';
import type { FielderController } from './FielderController.js';
import type { FielderIntent } from './FielderIntent.js';
import type { FielderState } from './FielderState.js';
import type { PlayEvent } from './PlayEvent.js';
import type { PlayState } from './PlayState.js';
import type { RunnerController } from './RunnerController.js';
import type { RunnerState } from './RunnerState.js';
import { releasePoint, throwSpeed } from './throws.js';

export const RUNNER_SPEED = 7.2;
export const BATTER_START = 0.25;
const RUNNER_START = 0.15;
const LEAD = 1.5;
const DIVE_ARMS = 1.5;
const DIVE_REACH = 0.9;
const DIVE_HEIGHT = 1.8;
const BODY = 0.4;
export const THROW_TIME = 0.45;
export const THROW_RELEASE = 0.26;
export const CATCH_HEIGHT = 2.5;
/** No glove gets to a batted ball this soon after contact, so a foul tip or a ball straight back past the catcher is only a foul. */
export const OFF_THE_BAT = 0.3;
/** How high the glove reaches above the feet in the air of a jump, the arm stretched over the head. */
export const JUMP_GLOVE = 2.75;
/** A jump within this many metres of the outfield wall plants a foot on it and springs high enough for the glove to clear its top by GLOVE_OVER. */
const WALL_PLANT = 1.2;
const GLOVE_OVER = 1.2;
/** Metres past the wall where the batted ball is beyond every fielder's reach. */
const GONE = 1;
export const TAG_REACH = 1;
const ON_BAG = 0.05;
/** A free runner slower than this, in m/s, is standing; a jump faster than TELEPORT is a move, not running. */
const STILL = 0.6;
const TELEPORT = 30;
/** How squarely a free runner must head at a bag, as the cosine of the angle off it, to count as running to it. */
const HEADING = 0.3;
/** A fielder with the ball this close to a free runner off their bag sets the baseline they may not leave by LANE_WIDTH (3 ft). */
export const TAG_ATTEMPT = 3;
const LANE_RELEASE = 2;
export const LANE_WIDTH = 0.91;
/** A batter past first stays protected until this far into fair territory, which counts as making for second. */
export const OVERRUN_LANE = 1.5;
/** Metres a free runner may get ahead of the runner in front of them before they have passed them. */
export const PASS = 0.5;
/** On a home run trot a bot keeps this far behind the runner ahead of them. */
export const TROT_GAP = 3;
const OWN_THROW = 0.6;
const SAMPLES = 6;
const ACCEL = 14;
const TURN = 12;

const IDLE: FielderIntent = { move: new THREE.Vector2(), sprint: false, dive: false, jump: false, throw: null, look: null, fieldBatted: true, takeThrows: true };
const NO_SPIN = new THREE.Vector3();
const sample = new THREE.Vector3();
const segment = new THREE.Vector3();
const arms = new THREE.Vector2();
const scratch = new THREE.Vector3();
const stride = new THREE.Vector2();
const legFrom = new THREE.Vector3();
const legTo = new THREE.Vector3();

/** Take-off speed of a jump with a foot planted on the wall, read from the wall's live height. */
function wallJumpLift(): number {
  return Math.max(JUMP_LIFT, Math.sqrt(2 * GRAVITY * Math.max(0, FENCE_HEIGHT + GLOVE_OVER - JUMP_GLOVE)));
}

/** How far over the top of the outfield wall the glove gets at the peak of a jump taken at the wall. */
export function gloveOverWall(): number {
  const lift = wallJumpLift();
  return (lift * lift) / (2 * GRAVITY) + JUMP_GLOVE - FENCE_HEIGHT;
}

export function newFielder(id: string, spot: THREE.Vector3, heading: number, reach = 0.85, stats: Readonly<PlayerStats> = DEFAULT_PLAYER_STATS, range = 1): FielderState {
  return {
    id,
    stats,
    range,
    position: spot.clone(),
    velocity: new THREE.Vector3(),
    heading,
    reach,
    ...newLeaps(),
    throwAt: null,
    throwing: null,
  };
}

/** Bases 1 to 3 with a runner; runners are forced only while every base behind them is taken. */
function newRunners(onBase: number[]): RunnerState[] {
  const bases = [0, ...onBase].sort((a, b) => a - b);
  return bases.map((base) => {
    const along = base === 0 ? 0 : base * BASE_PATH + LEAD;
    const forced = bases.filter((other) => other < base).length === base;
    return {
      speed: RUNNER_SPEED * runSpeedFactor(DEFAULT_STAT),
      base,
      along,
      goal: along,
      position: alongBases(along),
      free: false,
      startAt: Infinity,
      forced,
      mustReturn: false,
      out: false,
      scored: false,
      touched: base,
      onBag: false,
      overrun: false,
      lane: null,
      laneBag: 0,
    };
  });
}

/** Distance on the ground from (x, z) to the segment from a to a + d. */
function toSegment(x: number, z: number, a: THREE.Vector3, d: THREE.Vector2): number {
  const length = d.lengthSq();
  const t = length > 1e-9 ? THREE.MathUtils.clamp(((x - a.x) * d.x + (z - a.z) * d.y) / length, 0, 1) : 0;
  return Math.hypot(x - (a.x + d.x * t), z - (a.z + d.y * t));
}

/**
 * Steps one play as plain data: fielders move by their controllers' intents, the ball follows deterministic
 * paths, catches happen inside fixed reaches and the umpire rules forces, tags and bases. Nothing here is random.
 */
export class FieldingPlay {
  readonly state: PlayState;
  private readonly fielderControllers = new Map<string, FielderController>();
  private readonly intents = new Map<string, FielderIntent>();
  private readonly runnerControllers = new Map<number, RunnerController>();
  /** Where each free runner stood a frame ago, so a bag run over between frames still counts as touched. */
  private readonly lastAt = new Map<RunnerState, THREE.Vector3>();

  constructor(onBase: number[]) {
    this.state = {
      clock: 0,
      contactAt: null,
      hit: null,
      landed: false,
      caughtOnFly: false,
      homeRun: false,
      zone: null,
      ball: {
        holder: null,
        kind: null,
        path: [],
        step: PATH_STEP,
        startAt: 0,
        landing: 0,
        position: new THREE.Vector3(),
        previous: new THREE.Vector3(),
        thrower: null,
      },
      fielders: [],
      runners: newRunners(onBase),
      outs: 0,
      runs: 0,
      events: [],
    };
  }

  addFielder(fielder: FielderState, controller: FielderController) {
    this.state.fielders.push(fielder);
    this.fielderControllers.set(fielder.id, controller);
  }

  driveRunners(controller: (runner: RunnerState) => RunnerController) {
    for (const runner of this.state.runners) this.runnerControllers.set(runner.base, controller(runner));
  }

  fielder(id: string): FielderState | undefined {
    return this.state.fielders.find((fielder) => fielder.id === id);
  }

  /** Puts the ball on a path that starts now. */
  launch(kind: BallKind, path: THREE.Vector3[], step: number, landing: number, thrower: string | null = null) {
    const { ball } = this.state;
    Object.assign(ball, { holder: null, kind, path, step, startAt: this.state.clock, landing, thrower });
    ball.position.copy(path[0] ?? ball.position);
    ball.previous.copy(ball.position);
  }

  /** The batter has hit it: the ball takes the batted path and the runners go. A zone makes a fly a catch by touch. */
  hit(result: HitResult, zone: CatchZone | null = null) {
    const { state } = this;
    state.contactAt = state.clock;
    state.hit = result.kind;
    state.zone = zone;
    this.launch('batted', result.path, PATH_STEP, result.landing);
    for (const runner of state.runners) runner.startAt = state.clock + (runner.base === 0 ? BATTER_START : RUNNER_START);
  }

  private record(event: Omit<PlayEvent, 'at'>) {
    this.state.events.push({ ...event, at: this.state.clock });
  }

  step(dt: number) {
    const { state } = this;
    state.clock += dt;
    for (const fielder of state.fielders) {
      const controller = this.fielderControllers.get(fielder.id);
      const intent = controller ? controller.think(state, fielder, dt) : IDLE;
      this.intents.set(fielder.id, intent);
      this.moveFielder(fielder, intent, dt);
    }
    const landed = state.landed;
    this.moveBall();
    if (!landed && state.landed) this.catchInZone();
    this.catchBall();
    this.clearWall();
    for (const runner of state.runners) {
      const controller = this.runnerControllers.get(runner.base);
      if (controller && !runner.out && !runner.scored) {
        const intent = controller.think(state, runner);
        if (runner.free && intent.at && state.contactAt !== null) this.follow(runner, intent.at, dt);
        else runner.goal = intent.goal;
      }
      if (state.homeRun && !runner.free && !runner.out && !runner.scored) runner.goal = this.trotGoal(runner);
      if (!runner.free || state.contactAt === null) this.moveRunner(runner, dt);
    }
    this.umpire();
  }

  /** True from take-off until the slide stops: the whole time a dive can catch. */
  diving(fielder: FielderState): boolean {
    return diving(fielder, this.state.clock);
  }

  /** True while getting back up after a dive, when nothing can be fielded. */
  down(fielder: FielderState): boolean {
    return gettingUp(fielder, this.state.clock);
  }

  /** True from take-off until the feet are back on the ground. */
  jumping(fielder: FielderState): boolean {
    return jumping(fielder);
  }

  private moveFielder(fielder: FielderState, intent: FielderIntent, dt: number) {
    const now = this.state.clock;
    const { velocity, position } = fielder;
    settleLeaps(fielder, now);
    if (fielder.throwAt !== null && now - fielder.throwAt >= THROW_TIME) fielder.throwAt = null;
    if (!diveVelocity(fielder, now, velocity) && fielder.jumpAt === null) this.act(fielder, intent, dt);
    position.addScaledVector(velocity, dt);
    position.y = leapHeight(fielder, now);
    this.keepInside(position);

    if (fielder.throwing && fielder.throwAt !== null && now - fielder.throwAt >= THROW_RELEASE) this.release(fielder);
  }

  /** On their feet: still recovering or throwing, or starting a dive, a jump or a throw, or running. */
  private act(fielder: FielderState, intent: FielderIntent, dt: number) {
    const now = this.state.clock;
    const { velocity } = fielder;
    const holding = this.state.ball.holder === fielder.id;
    if (now < fielder.readyAt || fielder.throwAt !== null) {
      velocity.set(0, 0, 0);
    } else if (intent.dive && !holding) {
      fielder.heading = startDive(fielder, now, intent.move, fielder.heading, fielder.velocity, fielder.stats.speed);
    } else if (intent.jump && !holding) {
      this.jump(fielder);
    } else if (intent.throw && holding) {
      const { direction } = intent.throw;
      fielder.throwAt = now;
      fielder.throwing = { direction: direction.clone().normalize(), power: intent.throw.power };
      if (Math.hypot(direction.x, direction.z) > 1e-3) fielder.heading = Math.atan2(direction.x, direction.z);
      velocity.set(0, 0, 0);
    } else {
      this.run(fielder, intent, dt);
    }
  }

  private run(fielder: FielderState, intent: FielderIntent, dt: number) {
    const { velocity, position } = fielder;
    const speed = (intent.sprint ? SPRINT_SPEED : WALK_SPEED) * runSpeedFactor(fielder.stats.speed);
    const blend = Math.min(1, ACCEL * dt);
    velocity.x += (intent.move.x * speed - velocity.x) * blend;
    velocity.z += (intent.move.y * speed - velocity.z) * blend;
    const moving = intent.move.lengthSq() > 0.01;
    const { look } = intent;
    if (!moving && !look) return;
    const target = moving ? Math.atan2(intent.move.x, intent.move.y) : Math.atan2((look?.x ?? 0) - position.x, (look?.z ?? 0) - position.z);
    fielder.heading += Math.atan2(Math.sin(target - fielder.heading), Math.cos(target - fielder.heading)) * Math.min(1, dt * TURN);
  }

  /** The on-foot jump; at the outfield wall a planted foot springs higher. */
  private jump(fielder: FielderState) {
    const { position } = fielder;
    const atWall = fenceReach(position.x, position.z) - Math.hypot(position.x, position.z) < WALL_PLANT;
    startJump(fielder, this.state.clock, atWall ? wallJumpLift() : JUMP_LIFT);
  }

  private keepInside(position: THREE.Vector3) {
    position.z = Math.max(BACKSTOP_Z + 0.6, position.z);
    const distance = Math.hypot(position.x, position.z);
    const limit = fenceReach(position.x, position.z) - 0.6;
    if (distance > limit) {
      position.x *= limit / distance;
      position.z *= limit / distance;
    }
  }

  private release(fielder: FielderState) {
    const { throwing } = fielder;
    if (!throwing || this.state.ball.holder !== fielder.id) return;
    fielder.throwing = null;
    const from = releasePoint(fielder.position, throwing.direction);
    const result = flyBall(from, throwing.direction.clone().multiplyScalar(throwSpeed(throwing.power, fielder.stats.strength)), NO_SPIN);
    this.launch('thrown', result.path, PATH_STEP, result.landing, fielder.id);
    this.record({ kind: 'throw', fielder: fielder.id });
  }

  private moveBall() {
    const { ball, clock } = this.state;
    ball.previous.copy(ball.position);
    const holder = ball.holder ? this.fielder(ball.holder) : undefined;
    if (holder) {
      ball.position.copy(holder.position).setY(holder.position.y + 1.1);
      return;
    }
    if (!ball.kind || ball.path.length === 0) return;
    const since = clock - ball.startAt;
    const index = Math.max(0, since / ball.step);
    const n = Math.min(ball.path.length - 1, Math.floor(index));
    const a = ball.path[n];
    const b = ball.path[n + 1] ?? a;
    if (a && b) ball.position.lerpVectors(a, b, Math.min(1, index - n));
    if (ball.kind === 'batted' && !this.state.landed && index >= ball.landing) this.state.landed = true;
  }

  private takes(fielder: FielderState, kind: BallKind): boolean {
    const intent = this.intents.get(fielder.id) ?? IDLE;
    return kind === 'batted' ? intent.fieldBatted : intent.takeThrows;
  }

  /** The ground a diving fielder covers: from the body out along the dive to the glove. */
  private divingArms(fielder: FielderState): THREE.Vector2 {
    return arms.copy(fielder.diveDirection).multiplyScalar(DIVE_ARMS);
  }

  /** As a zoned fly comes down, any fielder whose body touches the circle has it. */
  private catchInZone() {
    const { state } = this;
    const { zone, ball } = state;
    if (!zone || ball.holder || ball.kind !== 'batted') return;
    for (const fielder of state.fielders) {
      if (this.down(fielder) || !this.takes(fielder, 'batted')) continue;
      const diving = this.diving(fielder);
      const gap = diving
        ? toSegment(zone.centre.x, zone.centre.z, fielder.position, this.divingArms(fielder)) - DIVE_REACH / 2
        : Math.hypot(zone.centre.x - fielder.position.x, zone.centre.z - fielder.position.z) - BODY;
      if (gap > zone.radius) continue;
      this.give(fielder, true, diving, false, this.jumping(fielder));
      return;
    }
  }

  /**
   * The ball is caught when its path this frame passes within the fielder's reach: wider, higher off the ground and
   * out along the dive while diving, higher still in a jump. A zoned fly coming down is caught within the zone's reach.
   */
  private catchBall() {
    const { state } = this;
    const { ball } = state;
    if (ball.holder || (ball.kind !== 'batted' && ball.kind !== 'thrown')) return;
    const zone = ball.kind === 'batted' && !state.landed ? state.zone : null;
    const since = state.clock - ball.startAt;
    if (ball.kind === 'batted' && since < OFF_THE_BAT) return;
    segment.subVectors(ball.position, ball.previous);
    for (const fielder of state.fielders) {
      if (fielder.id === ball.thrower && since < OWN_THROW) continue;
      if (this.down(fielder) || !this.takes(fielder, ball.kind)) continue;
      const diving = this.diving(fielder);
      const jumping = this.jumping(fielder);
      const reach = zone ? zone.reach : diving ? DIVE_REACH : fielder.reach;
      const top = fielder.position.y + (diving ? DIVE_HEIGHT : jumping ? JUMP_GLOVE : CATCH_HEIGHT);
      const along = diving ? this.divingArms(fielder) : arms.set(0, 0);
      if (!this.passesWithin(fielder.position, along, reach, top)) continue;
      this.give(fielder, ball.kind === 'batted' && !state.landed, diving, ball.kind === 'thrown', jumping);
      return;
    }
  }

  /** A home run that gets past every glove at the wall scores the batter and every runner. */
  private clearWall() {
    const { state } = this;
    const { ball } = state;
    if (state.homeRun || state.hit !== 'homeRun' || ball.kind !== 'batted' || ball.holder || state.caughtOnFly) return;
    const beyond = Math.hypot(ball.position.x, ball.position.z) - fenceReach(ball.position.x, ball.position.z);
    const stopped = state.clock - ball.startAt >= (ball.path.length - 1) * ball.step;
    if (beyond < GONE && !(stopped && beyond > 0)) return;
    state.homeRun = true;
    if (state.runners.some((runner) => runner.free && !runner.out && !runner.scored)) {
      for (const runner of state.runners) {
        runner.forced = false;
        runner.mustReturn = false;
        runner.lane = null;
      }
      return;
    }
    for (const runner of state.runners) {
      if (runner.out || runner.scored) continue;
      runner.scored = true;
      runner.touched = 4;
      runner.along = basesRound();
      runner.goal = basesRound();
      alongBases(runner.along, runner.position);
      state.runs++;
      this.record({ kind: 'score', runner: runner.base, base: 4 });
    }
  }

  /** Whether the ball's segment this frame comes within `reach` of the ground segment from `from` along `along`, below `top`. */
  private passesWithin(from: THREE.Vector3, along: THREE.Vector2, reach: number, top: number): boolean {
    const { ball } = this.state;
    for (let s = 0; s <= SAMPLES; s++) {
      sample.copy(ball.previous).addScaledVector(segment, s / SAMPLES);
      if (sample.y <= top && toSegment(sample.x, sample.z, from, along) <= reach) return true;
    }
    return false;
  }

  private give(fielder: FielderState, fly: boolean, diving: boolean, thrown: boolean, jumping: boolean) {
    const { state } = this;
    state.ball.holder = fielder.id;
    state.ball.position.copy(fielder.position).setY(fielder.position.y + 1.1);
    this.record({ kind: 'catch', fielder: fielder.id, fly, diving, jumping, thrown });
    if (fly) this.catchOnFly();
  }

  private catchOnFly() {
    const { state } = this;
    state.caughtOnFly = true;
    for (const runner of state.runners) {
      runner.forced = false;
      if (runner.base === 0) this.out(runner, 0);
      else if (runner.free ? !(runner.touched === runner.base && this.near(runner, runner.base)) : runner.along > runner.base * BASE_PATH + ON_BAG) runner.mustReturn = true;
    }
  }

  /** An out also lifts the force on every runner ahead, as they no longer have to make room. */
  private out(runner: RunnerState, base: number, margin?: number, how: Pick<PlayEvent, 'tag' | 'doubledOff' | 'lane' | 'passed'> = {}) {
    runner.out = true;
    runner.goal = runner.along;
    runner.onBag = false;
    this.state.outs++;
    for (const other of this.state.runners) if (other.base > runner.base) other.forced = false;
    const event: Omit<PlayEvent, 'at'> = { kind: 'out', runner: runner.base, base, ...how };
    if (margin !== undefined) event.margin = margin;
    this.record(event);
  }

  private moveRunner(runner: RunnerState, dt: number) {
    if (!runner.out && !runner.scored && this.state.clock >= runner.startAt) {
      const gap = runner.goal - runner.along;
      runner.along += Math.sign(gap) * Math.min(Math.abs(gap), runner.speed * dt);
    }
    alongBases(runner.along, runner.position);
  }

  /** A free runner is wherever the player's body is; how far along their leg they are and where they are heading is read off that. */
  private follow(runner: RunnerState, at: THREE.Vector3, dt: number) {
    const { position } = runner;
    const last = this.lastAt.get(runner);
    if (last) last.copy(position);
    else this.lastAt.set(runner, position.clone());
    const dx = at.x - position.x;
    const dz = at.z - position.z;
    const distance = Math.hypot(dx, dz);
    position.set(at.x, 0, at.z);
    runner.along = this.progress(runner);
    const speed = dt > 0 ? distance / dt : 0;
    runner.goal = speed < STILL || speed > TELEPORT ? runner.along : this.heading(runner, dx / distance, dz / distance);
  }

  /** Metres round the bases to a free runner's foot of the line along the leg from their last bag to the next. */
  private progress(runner: RunnerState): number {
    const leg = THREE.MathUtils.clamp(runner.touched, 0, 3);
    basePoint(leg, legFrom);
    basePoint(leg + 1, legTo).sub(legFrom);
    const t = ((runner.position.x - legFrom.x) * legTo.x + (runner.position.z - legFrom.z) * legTo.z) / legTo.lengthSq();
    return (leg + THREE.MathUtils.clamp(t, 0, 1)) * BASE_PATH;
  }

  /** The goal a free runner moving along (ux, uz) is running for: the next bag, or back to the one they must be on. */
  private heading(runner: RunnerState, ux: number, uz: number): number {
    const toward = (n: number) => {
      touchPoint(n, scratch);
      const x = scratch.x - runner.position.x;
      const z = scratch.z - runner.position.z;
      const d = Math.hypot(x, z);
      return d < 1e-6 ? 1 : (x * ux + z * uz) / d;
    };
    const ahead = runner.mustReturn ? null : Math.min(4, runner.touched + 1);
    const back = runner.touched;
    const forward = ahead === null ? -Infinity : toward(ahead);
    const backward = toward(back);
    if (Math.max(forward, backward) < HEADING) return runner.along;
    return ahead !== null && forward >= backward ? ahead * BASE_PATH : back * BASE_PATH;
  }

  /** Round to home on a home run, never closer than TROT_GAP behind the runner ahead. */
  private trotGoal(runner: RunnerState): number {
    let goal = basesRound();
    for (const other of this.state.runners) {
      if (other.base > runner.base && !other.out && !other.scored) goal = Math.min(goal, other.along - TROT_GAP);
    }
    return Math.max(runner.along, goal);
  }

  /** True while a free runner's body is on bag n. */
  private near(runner: RunnerState, n: number): boolean {
    touchPoint(n, scratch);
    return Math.hypot(scratch.x - runner.position.x, scratch.z - runner.position.z) <= TOUCH_REACH;
  }

  /** True when a free runner's body passed over bag n since the last frame. */
  private crossed(runner: RunnerState, n: number): boolean {
    const last = this.lastAt.get(runner);
    if (!last) return this.near(runner, n);
    touchPoint(n, scratch);
    stride.set(runner.position.x - last.x, runner.position.z - last.z);
    return toSegment(scratch.x, scratch.z, last, stride) <= TOUCH_REACH;
  }

  /** A bag belongs to the lead runner while both stand on it, so the runner behind is not safe there. */
  private owns(runner: RunnerState, n: number): boolean {
    touchPoint(n, scratch);
    return this.state.runners.every(
      (other) => other.base <= runner.base || other.out || other.scored || Math.hypot(scratch.x - other.position.x, scratch.z - other.position.z) > TOUCH_REACH,
    );
  }

  /** How far a free runner is off the line from where they stood when the tag came at them to the bag they were going for. */
  private offLane(runner: RunnerState): number {
    const { lane } = runner;
    if (!lane) return 0;
    touchPoint(runner.laneBag, scratch);
    const x = scratch.x - lane.x;
    const z = scratch.z - lane.z;
    const length = Math.hypot(x, z);
    if (length < 1e-3) return 0;
    return Math.abs((runner.position.x - lane.x) * z - (runner.position.z - lane.z) * x) / length;
  }

  private reach(runner: RunnerState, base: number) {
    const { state } = this;
    runner.touched = base;
    runner.forced = false;
    if (runner.free && runner.base === 0 && base === 1) runner.overrun = true;
    if (base >= 4) {
      runner.scored = true;
      runner.onBag = false;
      runner.along = basesRound();
      state.runs++;
      this.record({ kind: 'score', runner: runner.base, base: 4 });
    } else this.record({ kind: 'safe', runner: runner.base, base });
  }

  /** Forces and double plays off a caught fly when the ball beats the runner to the bag, tags off the bag, bases touched, and runs; no outs on a home run. */
  private umpire() {
    const { state } = this;
    if (state.contactAt === null) return;
    const holder = !state.homeRun && state.ball.holder ? this.fielder(state.ball.holder) : undefined;
    for (const runner of state.runners) {
      if (runner.out || runner.scored) continue;
      if (runner.free) this.umpireFree(runner, holder);
      else this.umpireTrack(runner, holder);
    }
  }

  private umpireTrack(runner: RunnerState, holder: FielderState | undefined) {
    const { state } = this;
    const bag = scratch;
    const next = runner.touched + 1;
    const start = runner.base * BASE_PATH;
    if (runner.mustReturn && runner.along <= start + ON_BAG) {
      runner.mustReturn = false;
      runner.touched = runner.base;
    }
    if (holder && runner.mustReturn && holder.position.distanceTo(bagPoint(runner.base, bag)) <= BAG_REACH) {
      this.out(runner, runner.base, (runner.along - start) / runner.speed, { doubledOff: true });
      return;
    }
    if (holder && runner.forced && next === runner.base + 1 && runner.along < next * BASE_PATH) {
      if (holder.position.distanceTo(bagPoint(next, bag)) <= BAG_REACH) {
        this.out(runner, next, (next * BASE_PATH - runner.along) / runner.speed);
        return;
      }
    }
    runner.onBag = Math.abs(runner.along - runner.touched * BASE_PATH) < ON_BAG && !runner.mustReturn;
    if (holder && !runner.onBag && state.clock >= runner.startAt) {
      if (Math.hypot(runner.position.x - holder.position.x, runner.position.z - holder.position.z) <= TAG_REACH) {
        this.tagOut(runner, holder, next);
        return;
      }
    }
    if (!runner.mustReturn && runner.along >= next * BASE_PATH - 1e-6) this.reach(runner, next);
  }

  /** The same rules for a runner who goes wherever they like: bags count when the body passes over them, in order. */
  private umpireFree(runner: RunnerState, holder: FielderState | undefined) {
    const { state } = this;
    const bag = scratch;
    if (runner.overrun && (runner.position.x + runner.position.z) * Math.SQRT1_2 > OVERRUN_LANE) runner.overrun = false;
    if (runner.mustReturn && this.crossed(runner, runner.touched)) {
      if (runner.touched <= runner.base) {
        runner.mustReturn = false;
        runner.touched = runner.base;
      } else runner.touched--;
    }
    if (holder && runner.mustReturn && holder.position.distanceTo(bagPoint(runner.base, bag)) <= BAG_REACH) {
      this.out(runner, runner.base, toBag(runner, runner.base) / runner.speed, { doubledOff: true });
      return;
    }
    const next = runner.touched + 1;
    if (holder && runner.forced && next === runner.base + 1 && !this.crossed(runner, next) && holder.position.distanceTo(bagPoint(next, bag)) <= BAG_REACH) {
      this.out(runner, next, toBag(runner, next) / runner.speed);
      return;
    }
    const standing = !runner.mustReturn && runner.touched >= 1 && this.near(runner, runner.touched) && this.owns(runner, runner.touched);
    runner.onBag = standing || (runner.overrun && runner.touched === 1);
    if (holder && !runner.onBag && state.clock >= runner.startAt) {
      const gap = Math.hypot(runner.position.x - holder.position.x, runner.position.z - holder.position.z);
      if (!runner.lane && gap <= TAG_ATTEMPT) {
        runner.lane = runner.position.clone();
        runner.laneBag = runner.mustReturn || runner.goal < runner.along - 1e-3 ? runner.touched : Math.min(4, next);
      } else if (runner.lane && gap > TAG_ATTEMPT + LANE_RELEASE) runner.lane = null;
      if (this.offLane(runner) > LANE_WIDTH) {
        this.out(runner, runner.laneBag, undefined, { lane: true });
        return;
      }
      if (gap <= TAG_REACH) {
        this.tagOut(runner, holder, next);
        return;
      }
    } else runner.lane = null;
    if (!state.homeRun && !runner.mustReturn) {
      const passed = state.runners.some((other) => other.base > runner.base && !other.out && !other.scored && runner.along > other.along + PASS);
      if (passed) {
        this.out(runner, Math.min(4, next), undefined, { passed: true });
        return;
      }
    }
    if (!runner.mustReturn && next <= 4 && this.crossed(runner, next)) this.reach(runner, next);
  }

  private tagOut(runner: RunnerState, holder: FielderState, next: number) {
    const target = runner.goal >= runner.along ? next : runner.touched;
    const waited = this.state.clock - this.caughtAt(holder.id);
    this.out(runner, target, toBag(runner, target) / runner.speed + waited, { tag: true });
  }

  /** When the fielder last caught the ball, so a tag's margin counts how long they waited with it. */
  private caughtAt(fielder: string): number {
    for (let n = this.state.events.length - 1; n >= 0; n--) {
      const event = this.state.events[n];
      if (event?.kind === 'catch' && event.fielder === fielder) return event.at;
    }
    return this.state.clock;
  }

  /** True once every runner has come round on a home run, or nobody is still running and the ball is not in the air on a throw or a fly. */
  get settled(): boolean {
    const { state } = this;
    if (state.homeRun) return state.runners.every((runner) => runner.out || runner.scored);
    const running = state.runners.some((runner) => !runner.out && !runner.scored && (state.clock < runner.startAt || Math.abs(runner.goal - runner.along) > 1e-3));
    if (running) return false;
    const { ball } = state;
    if (ball.holder || !ball.kind) return true;
    return state.clock - ball.startAt > ball.landing * ball.step + 0.6;
  }
}
