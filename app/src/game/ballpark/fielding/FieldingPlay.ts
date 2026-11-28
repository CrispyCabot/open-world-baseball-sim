import { DEFAULT_PLAYER_STATS, DEFAULT_STAT, type PlayerStats } from '@owbs/shared';
import * as THREE from 'three';
import { SPRINT_SPEED, WALK_SPEED } from '../../Player.js';
import { runSpeedFactor } from '../../stats/effects.js';
import { BASE_PATH, BACKSTOP_Z, FENCE_HEIGHT, FIELD_HALF_WIDTH, fenceReach } from '../field.js';
import { GRAVITY, PATH_STEP, flyBall } from '../flight.js';
import type { HitResult } from '../HitResult.js';
import type { BallKind } from './BallState.js';
import type { CatchZone } from './CatchZone.js';
import { BAG_REACH, BASES_ROUND, alongBases, bagPoint } from './diamond.js';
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
const DIVE_SPEED = 7.5;
const DIVE_BOOST = 2;
const MAX_DIVE_SPEED = 10;
const DIVE_LIFT = 2.6;
/** Seconds in the air on a dive, from its lift. */
export const DIVE_AIR = (2 * DIVE_LIFT) / GRAVITY;
export const DIVE_SLIDE = 0.14;
const GET_UP = 0.26;
export const DIVE_TOTAL = DIVE_AIR + DIVE_SLIDE + GET_UP;
const DIVE_ARMS = 1.5;
const DIVE_REACH = 0.9;
const DIVE_HEIGHT = 1.8;
const BODY = 0.4;
export const THROW_TIME = 0.45;
export const THROW_RELEASE = 0.26;
export const CATCH_HEIGHT = 2.5;
const JUMP_LIFT = 3.3;
/** How high the glove reaches above the feet in the air of a jump, the arm stretched over the head. */
export const JUMP_GLOVE = 2.75;
/** A jump within this many metres of the outfield wall plants a foot on it and springs high enough for the glove to clear its top by GLOVE_OVER. */
const WALL_PLANT = 1.2;
const GLOVE_OVER = 0.75;
/** Metres past the wall where the batted ball is beyond every fielder's reach. */
const GONE = 1;
const TAG_REACH = 1;
const ON_BAG = 0.05;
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

export function jumpAir(lift: number): number {
  return (2 * lift) / GRAVITY;
}

/** Take-off speed of a jump with a foot planted on the wall, read from the wall's live height. */
function wallJumpLift(): number {
  return Math.max(JUMP_LIFT, Math.sqrt(2 * GRAVITY * Math.max(0, FENCE_HEIGHT + GLOVE_OVER - JUMP_GLOVE)));
}

/** How far over the top of the outfield wall the glove gets at the peak of a jump taken at the wall. */
export function gloveOverWall(): number {
  const lift = wallJumpLift();
  return (lift * lift) / (2 * GRAVITY) + JUMP_GLOVE - FENCE_HEIGHT;
}

export function newFielder(id: string, spot: THREE.Vector3, heading: number, reach = 0.85, stats: Readonly<PlayerStats> = DEFAULT_PLAYER_STATS): FielderState {
  return {
    id,
    stats,
    position: spot.clone(),
    velocity: new THREE.Vector3(),
    heading,
    reach,
    diveAt: null,
    diveDirection: new THREE.Vector2(),
    diveSpeed: 0,
    jumpAt: null,
    jumpLift: 0,
    throwAt: null,
    throwing: null,
    readyAt: 0,
  };
}

/** Bases 1 to 3 with a runner; runners are forced only while every base behind them is taken. */
function newRunners(onBase: number[]): RunnerState[] {
  const bases = [0, ...onBase].sort((a, b) => a - b);
  return bases.map((base) => {
    const along = base === 0 ? 0 : base * BASE_PATH + LEAD;
    const forced = bases.filter((other) => other < base).length === base;
    return { speed: RUNNER_SPEED * runSpeedFactor(DEFAULT_STAT), base, along, goal: along, startAt: Infinity, forced, mustReturn: false, out: false, scored: false, touched: base };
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
      if (controller && !runner.out && !runner.scored) runner.goal = controller.think(state, runner).goal;
      this.moveRunner(runner, dt);
    }
    this.umpire();
  }

  private sinceDive(fielder: FielderState): number {
    return fielder.diveAt === null ? Infinity : this.state.clock - fielder.diveAt;
  }

  /** True from take-off until the slide stops: the whole time a dive can catch. */
  diving(fielder: FielderState): boolean {
    return this.sinceDive(fielder) < DIVE_AIR + DIVE_SLIDE;
  }

  /** True while getting back up after a dive, when nothing can be fielded. */
  down(fielder: FielderState): boolean {
    return !this.diving(fielder) && fielder.diveAt !== null && this.state.clock < fielder.readyAt;
  }

  /** True from take-off until the feet are back on the ground. */
  jumping(fielder: FielderState): boolean {
    return fielder.jumpAt !== null;
  }

  private moveFielder(fielder: FielderState, intent: FielderIntent, dt: number) {
    const now = this.state.clock;
    const { velocity, position } = fielder;
    if (fielder.diveAt !== null && now >= fielder.readyAt) fielder.diveAt = null;
    if (fielder.throwAt !== null && now - fielder.throwAt >= THROW_TIME) fielder.throwAt = null;
    if (fielder.jumpAt !== null && now - fielder.jumpAt >= jumpAir(fielder.jumpLift)) fielder.jumpAt = null;
    const since = this.sinceDive(fielder);

    if (since < DIVE_AIR) {
      velocity.set(fielder.diveDirection.x * fielder.diveSpeed, 0, fielder.diveDirection.y * fielder.diveSpeed);
    } else if (since < DIVE_AIR + DIVE_SLIDE) {
      const speed = fielder.diveSpeed * 0.5 * (1 - (since - DIVE_AIR) / DIVE_SLIDE);
      velocity.set(fielder.diveDirection.x * speed, 0, fielder.diveDirection.y * speed);
    } else if (fielder.jumpAt === null) {
      this.act(fielder, intent, dt);
    }
    position.addScaledVector(velocity, dt);
    const air = this.sinceDive(fielder);
    const up = fielder.jumpAt === null ? 0 : now - fielder.jumpAt;
    if (air < DIVE_AIR) position.y = Math.max(0, DIVE_LIFT * air - 0.5 * GRAVITY * air * air);
    else position.y = Math.max(0, fielder.jumpLift * up - 0.5 * GRAVITY * up * up);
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
      this.startDive(fielder, intent);
    } else if (intent.jump && !holding) {
      this.startJump(fielder);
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

  /** A dive is a leap: faster than a sprint, carrying on from the speed already going that way. */
  private startDive(fielder: FielderState, intent: FielderIntent) {
    const { move } = intent;
    const direction = fielder.diveDirection;
    direction.copy(move.lengthSq() > 0.01 ? move : new THREE.Vector2(Math.sin(fielder.heading), Math.cos(fielder.heading))).normalize();
    const carried = fielder.velocity.x * direction.x + fielder.velocity.z * direction.y;
    fielder.diveSpeed = THREE.MathUtils.clamp(carried + DIVE_BOOST, DIVE_SPEED, MAX_DIVE_SPEED);
    fielder.diveAt = this.state.clock;
    fielder.readyAt = this.state.clock + DIVE_TOTAL;
    fielder.heading = Math.atan2(direction.x, direction.y);
  }

  /** Straight up, carrying the ground speed already going; at the outfield wall a planted foot springs higher. */
  private startJump(fielder: FielderState) {
    const { position } = fielder;
    const atWall = fenceReach(position.x, position.z) - Math.hypot(position.x, position.z) < WALL_PLANT;
    fielder.jumpLift = atWall ? wallJumpLift() : JUMP_LIFT;
    fielder.jumpAt = this.state.clock;
    fielder.readyAt = this.state.clock + jumpAir(fielder.jumpLift);
  }

  private keepInside(position: THREE.Vector3) {
    position.x = THREE.MathUtils.clamp(position.x, -FIELD_HALF_WIDTH + 0.5, FIELD_HALF_WIDTH - 0.5);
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
    if (Math.hypot(ball.position.x, ball.position.z) < fenceReach(ball.position.x, ball.position.z) + GONE) return;
    state.homeRun = true;
    for (const runner of state.runners) {
      if (runner.out || runner.scored) continue;
      runner.scored = true;
      runner.touched = 4;
      runner.along = BASES_ROUND;
      runner.goal = BASES_ROUND;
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
      else if (runner.along > runner.base * BASE_PATH + ON_BAG) runner.mustReturn = true;
    }
  }

  private out(runner: RunnerState, base: number, margin?: number, how: Pick<PlayEvent, 'tag' | 'doubledOff'> = {}) {
    runner.out = true;
    runner.goal = runner.along;
    this.state.outs++;
    const event: Omit<PlayEvent, 'at'> = { kind: 'out', runner: runner.base, base, ...how };
    if (margin !== undefined) event.margin = margin;
    this.record(event);
  }

  private moveRunner(runner: RunnerState, dt: number) {
    if (runner.out || runner.scored || this.state.clock < runner.startAt) return;
    const gap = runner.goal - runner.along;
    runner.along += Math.sign(gap) * Math.min(Math.abs(gap), runner.speed * dt);
  }

  /** Forces and double plays off a caught fly when the ball beats the runner to the bag, tags off the bag, bases touched, and runs. */
  private umpire() {
    const { state } = this;
    if (state.contactAt === null) return;
    const holder = state.ball.holder ? this.fielder(state.ball.holder) : undefined;
    const bag = scratch;
    for (const runner of state.runners) {
      if (runner.out || runner.scored) continue;
      const next = runner.touched + 1;
      const start = runner.base * BASE_PATH;
      if (runner.mustReturn && runner.along <= start + ON_BAG) runner.mustReturn = false;
      if (holder && runner.mustReturn && holder.position.distanceTo(bagPoint(runner.base, bag)) <= BAG_REACH) {
        this.out(runner, runner.base, (runner.along - start) / runner.speed, { doubledOff: true });
        continue;
      }
      if (holder && runner.forced && next === runner.base + 1 && runner.along < next * BASE_PATH) {
        if (holder.position.distanceTo(bagPoint(next, bag)) <= BAG_REACH) {
          this.out(runner, next, (next * BASE_PATH - runner.along) / runner.speed);
          continue;
        }
      }
      const onBag = Math.abs(runner.along - runner.touched * BASE_PATH) < ON_BAG && !runner.mustReturn;
      if (holder && !onBag && state.clock >= runner.startAt) {
        const at = alongBases(runner.along, bag);
        if (Math.hypot(at.x - holder.position.x, at.z - holder.position.z) <= TAG_REACH) {
          const target = runner.goal >= runner.along ? next : runner.touched;
          const waited = state.clock - this.caughtAt(holder.id);
          this.out(runner, target, Math.abs(target * BASE_PATH - runner.along) / runner.speed + waited, { tag: true });
          continue;
        }
      }
      if (runner.along >= next * BASE_PATH - 1e-6) {
        runner.touched = next;
        runner.forced = false;
        if (next >= 4) {
          runner.scored = true;
          runner.along = BASES_ROUND;
          state.runs++;
          this.record({ kind: 'score', runner: runner.base, base: 4 });
        } else this.record({ kind: 'safe', runner: runner.base, base: next });
      }
    }
  }

  /** When the fielder last caught the ball, so a tag's margin counts how long they waited with it. */
  private caughtAt(fielder: string): number {
    for (let n = this.state.events.length - 1; n >= 0; n--) {
      const event = this.state.events[n];
      if (event?.kind === 'catch' && event.fielder === fielder) return event.at;
    }
    return this.state.clock;
  }

  /** True once a home run is gone, or nobody is still running and the ball is not in the air on a throw or a fly. */
  get settled(): boolean {
    const { state } = this;
    if (state.homeRun) return true;
    const running = state.runners.some((runner) => !runner.out && !runner.scored && (state.clock < runner.startAt || Math.abs(runner.goal - runner.along) > 1e-3));
    if (running) return false;
    const { ball } = state;
    if (ball.holder || !ball.kind) return true;
    return state.clock - ball.startAt > ball.landing * ball.step + 0.6;
  }
}
