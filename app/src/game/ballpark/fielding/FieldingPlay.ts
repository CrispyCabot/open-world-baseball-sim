import * as THREE from 'three';
import { SPRINT_SPEED, WALK_SPEED } from '../../Player.js';
import { BASE_PATH, BACKSTOP_Z, FIELD_HALF_WIDTH, fenceReach } from '../field.js';
import { PATH_STEP, flyBall } from '../flight.js';
import type { HitResult } from '../HitResult.js';
import type { BallKind } from './BallState.js';
import { BAG_REACH, BASES_ROUND, bagPoint } from './diamond.js';
import type { FielderController } from './FielderController.js';
import type { FielderIntent } from './FielderIntent.js';
import type { FielderState } from './FielderState.js';
import type { PlayEvent } from './PlayEvent.js';
import type { PlayState } from './PlayState.js';
import type { RunnerController } from './RunnerController.js';
import type { RunnerState } from './RunnerState.js';
import { RELEASE_HEIGHT, aimThrow, throwSpeed } from './throws.js';

export const RUNNER_SPEED = 7.2;
export const BATTER_START = 0.25;
const RUNNER_START = 0.15;
const LEAD = 1.5;
const DIVE_SPEED = 7;
export const DIVE_TIME = 0.4;
const DOWN_TIME = 0.85;
export const THROW_TIME = 0.45;
export const THROW_RELEASE = 0.26;
const CATCH_HEIGHT = 2.5;
const DIVE_HEIGHT = 1.3;
const OWN_THROW = 0.6;
const ACCEL = 14;
const TURN = 12;

const NO_SPIN = new THREE.Vector3();
const closest = new THREE.Vector3();
const segment = new THREE.Vector3();
const centre = new THREE.Vector2();

export function newFielder(id: string, spot: THREE.Vector3, heading: number): FielderState {
  return {
    id,
    position: spot.clone(),
    velocity: new THREE.Vector3(),
    heading,
    diveAt: null,
    diveDirection: new THREE.Vector2(),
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
    return { base, along, goal: along, startAt: Infinity, forced, out: false, scored: false, touched: base };
  });
}

/**
 * Steps one play as plain data: fielders move by their controllers' intents, the ball follows deterministic
 * paths, catches happen inside fixed reaches and the umpire rules forces and bases. Nothing here is random.
 */
export class FieldingPlay {
  readonly state: PlayState;
  private readonly fielderControllers = new Map<string, FielderController>();
  private readonly runnerControllers = new Map<number, RunnerController>();

  constructor(onBase: number[]) {
    this.state = {
      clock: 0,
      contactAt: null,
      hit: null,
      landed: false,
      caughtOnFly: false,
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

  /** The batter has hit it: the ball takes the batted path and the runners go. */
  hit(result: HitResult) {
    const { state } = this;
    state.contactAt = state.clock;
    state.hit = result.kind;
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
      if (controller) this.moveFielder(fielder, controller.think(state, fielder, dt), dt);
    }
    this.moveBall();
    this.catchBall();
    for (const runner of state.runners) {
      const controller = this.runnerControllers.get(runner.base);
      if (controller && !runner.out && !runner.scored) runner.goal = controller.think(state, runner).goal;
      this.moveRunner(runner, dt);
    }
    this.umpire();
  }

  /** True while the fielder is stretched out after a dive and cannot field. */
  down(fielder: FielderState): boolean {
    return fielder.diveAt !== null && this.state.clock - fielder.diveAt >= DIVE_TIME && this.state.clock < fielder.readyAt;
  }

  lunging(fielder: FielderState): boolean {
    return fielder.diveAt !== null && this.state.clock - fielder.diveAt < DIVE_TIME;
  }

  private moveFielder(fielder: FielderState, intent: FielderIntent, dt: number) {
    const now = this.state.clock;
    const { velocity, position } = fielder;
    const holding = this.state.ball.holder === fielder.id;
    if (fielder.diveAt !== null && now >= fielder.readyAt) fielder.diveAt = null;
    if (fielder.throwAt !== null && now - fielder.throwAt >= THROW_TIME) fielder.throwAt = null;

    if (this.lunging(fielder) && fielder.diveAt !== null) {
      const speed = DIVE_SPEED * (1 - (now - fielder.diveAt) / DIVE_TIME);
      velocity.set(fielder.diveDirection.x * speed, 0, fielder.diveDirection.y * speed);
    } else if (now < fielder.readyAt || fielder.throwAt !== null) {
      velocity.set(0, 0, 0);
    } else if (intent.dive && !holding) {
      const { move } = intent;
      fielder.diveDirection.copy(move.lengthSq() > 0.01 ? move : new THREE.Vector2(Math.sin(fielder.heading), Math.cos(fielder.heading))).normalize();
      fielder.diveAt = now;
      fielder.readyAt = now + DIVE_TIME + DOWN_TIME;
      fielder.heading = Math.atan2(fielder.diveDirection.x, fielder.diveDirection.y);
    } else if (intent.throw && holding) {
      fielder.throwAt = now;
      fielder.throwing = { target: intent.throw.target.clone(), power: intent.throw.power };
      fielder.heading = Math.atan2(intent.throw.target.x - position.x, intent.throw.target.z - position.z);
      velocity.set(0, 0, 0);
    } else {
      const speed = intent.sprint ? SPRINT_SPEED : WALK_SPEED;
      const blend = Math.min(1, ACCEL * dt);
      velocity.x += (intent.move.x * speed - velocity.x) * blend;
      velocity.z += (intent.move.y * speed - velocity.z) * blend;
      if (intent.move.lengthSq() > 0.01) {
        const target = Math.atan2(intent.move.x, intent.move.y);
        fielder.heading += Math.atan2(Math.sin(target - fielder.heading), Math.cos(target - fielder.heading)) * Math.min(1, dt * TURN);
      }
    }
    position.addScaledVector(velocity, dt);
    this.keepInside(position);

    if (fielder.throwing && fielder.throwAt !== null && now - fielder.throwAt >= THROW_RELEASE) this.release(fielder);
  }

  private keepInside(position: THREE.Vector3) {
    position.x = THREE.MathUtils.clamp(position.x, -FIELD_HALF_WIDTH + 0.5, FIELD_HALF_WIDTH - 0.5);
    position.z = Math.max(BACKSTOP_Z + 0.6, position.z);
    const distance = Math.hypot(position.x, position.z);
    const limit = fenceReach(position.x, position.z) - 0.6;
    if (distance > limit) position.multiplyScalar(limit / distance);
    position.y = 0;
  }

  private release(fielder: FielderState) {
    const { throwing } = fielder;
    if (!throwing || this.state.ball.holder !== fielder.id) return;
    fielder.throwing = null;
    const facing = new THREE.Vector3(Math.sin(fielder.heading), 0, Math.cos(fielder.heading));
    const from = fielder.position.clone().addScaledVector(facing, 0.3).setY(RELEASE_HEIGHT);
    const result = flyBall(from, aimThrow(from, throwing.target, throwSpeed(throwing.power)), NO_SPIN);
    this.launch('thrown', result.path, PATH_STEP, result.landing, fielder.id);
    this.record({ kind: 'throw', fielder: fielder.id });
  }

  private moveBall() {
    const { ball, clock } = this.state;
    ball.previous.copy(ball.position);
    const holder = ball.holder ? this.fielder(ball.holder) : undefined;
    if (holder) {
      ball.position.copy(holder.position).setY(1.1);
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

  /** The ball is caught when its path this frame passes within the fielder's reach: wider and lower while diving. */
  private catchBall() {
    const { state } = this;
    const { ball } = state;
    if (ball.holder || (ball.kind !== 'batted' && ball.kind !== 'thrown')) return;
    const since = state.clock - ball.startAt;
    for (const fielder of state.fielders) {
      if (fielder.id === ball.thrower && since < OWN_THROW) continue;
      if (this.down(fielder)) continue;
      const diving = this.lunging(fielder);
      centre.set(fielder.position.x, fielder.position.z);
      if (diving) centre.addScaledVector(fielder.diveDirection, 0.9);
      const reach = diving ? 1.25 : 0.85;
      const top = diving ? DIVE_HEIGHT : CATCH_HEIGHT;
      segment.subVectors(ball.position, ball.previous);
      const flat = segment.x * segment.x + segment.z * segment.z;
      const t = flat > 1e-9 ? THREE.MathUtils.clamp(((centre.x - ball.previous.x) * segment.x + (centre.y - ball.previous.z) * segment.z) / flat, 0, 1) : 1;
      closest.copy(ball.previous).addScaledVector(segment, t);
      if (Math.hypot(closest.x - centre.x, closest.z - centre.y) > reach || closest.y > top) continue;
      const fly = ball.kind === 'batted' && !state.landed;
      ball.holder = fielder.id;
      ball.position.copy(fielder.position).setY(1.1);
      this.record({ kind: 'catch', fielder: fielder.id, fly, diving, thrown: ball.kind === 'thrown' });
      if (fly && state.hit !== 'ground') this.catchOnFly();
      return;
    }
  }

  private catchOnFly() {
    const { state } = this;
    state.caughtOnFly = true;
    for (const runner of state.runners) {
      runner.forced = false;
      if (runner.base === 0) this.out(runner, 0);
    }
  }

  private out(runner: RunnerState, base: number, margin?: number) {
    runner.out = true;
    runner.goal = runner.along;
    this.state.outs++;
    this.record(margin === undefined ? { kind: 'out', runner: runner.base, base } : { kind: 'out', runner: runner.base, base, margin });
  }

  private moveRunner(runner: RunnerState, dt: number) {
    if (runner.out || runner.scored || this.state.clock < runner.startAt) return;
    const gap = runner.goal - runner.along;
    runner.along += Math.sign(gap) * Math.min(Math.abs(gap), RUNNER_SPEED * dt);
  }

  /** Forces when a fielder with the ball is at the bag first, bases touched, and runs. */
  private umpire() {
    const { state } = this;
    const holder = state.ball.holder ? this.fielder(state.ball.holder) : undefined;
    const bag = new THREE.Vector3();
    for (const runner of state.runners) {
      if (runner.out || runner.scored) continue;
      const next = runner.touched + 1;
      if (holder && runner.forced && next === runner.base + 1 && runner.along < next * BASE_PATH && state.contactAt !== null) {
        if (holder.position.distanceTo(bagPoint(next, bag)) <= BAG_REACH) {
          this.out(runner, next, (next * BASE_PATH - runner.along) / RUNNER_SPEED);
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

  /** True once nobody is still running and the ball is not in the air on a throw or a fly. */
  get settled(): boolean {
    const { state } = this;
    const running = state.runners.some((runner) => !runner.out && !runner.scored && (state.clock < runner.startAt || Math.abs(runner.goal - runner.along) > 1e-3));
    if (running) return false;
    const { ball } = state;
    if (ball.holder || !ball.kind) return true;
    return state.clock - ball.startAt > ball.landing * ball.step + 0.6;
  }
}
