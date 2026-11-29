import { DEFAULT_STAT } from '@owbs/shared';
import * as THREE from 'three';
import type { LeapState } from './onFoot/LeapState.js';
import { DIVE_LIFT, GRAVITY, JUMP_LIFT, JUMP_WINDOW, clearLeaps, diveAmount, diveVelocity, diving, gettingUp, landJump, leaping, newLeaps, settleLeaps, startDive, startJump } from './onFoot/leaps.js';
import { runSpeedFactor } from './stats/effects.js';

const HALF_WIDTH = 0.3;
const STAND_HEIGHT = 1.85;
const CROUCH_HEIGHT = 1.15;
const STEP_HEIGHT = 0.45;
const COYOTE_TIME = 0.1;
/** Longest horizontal move resolved at once, under the box's half width, so nothing fast passes through a thin wall. */
const MAX_STEP = 0.25;
const SKIN = 1e-4;

export const WALK_SPEED = 4.5;
export const SPRINT_SPEED = 8;
export const CROUCH_SPEED = 2;

export class Player {
  readonly position: THREE.Vector3;
  readonly velocity = new THREE.Vector3();
  /** Horizontal speed carried off a vehicle, kept through the air and handed to `velocity` on landing. */
  readonly drift = new THREE.Vector3();
  /** The collider underfoot, or null on open ground. */
  ground: THREE.Box3 | null = null;
  heading = Math.PI;
  onGround = false;
  crouching = false;
  /** The Speed stat: scales walking, sprinting and crouching, and how far a dive carries. */
  speed = DEFAULT_STAT;
  /** Sloped ground that is not a box, such as a garage ramp: its height under a point, up to limit, or -Infinity. */
  surface: ((x: number, z: number, limit: number) => number) | null = null;
  /** The shared on-foot jump and dive, timed on `clock`. */
  readonly leaps: LeapState = newLeaps();
  private clock = 0;
  private sinceGround = 0;
  private readonly box = new THREE.Box3();
  private readonly lunge = new THREE.Vector3();

  constructor(spawn: THREE.Vector3) {
    this.position = spawn.clone();
  }

  get height(): number {
    return this.crouching ? CROUCH_HEIGHT : STAND_HEIGHT;
  }

  /** How far into a dive the figure should look, 0 to 1. */
  get diveAmount(): number {
    return diveAmount(this.leaps, this.clock);
  }

  /** Ends any jump or dive, as when something else takes over the body. */
  stopLeaps() {
    clearLeaps(this.leaps);
  }

  placeAt(spot: THREE.Vector3, heading = this.heading) {
    this.position.copy(spot);
    this.velocity.set(0, 0, 0);
    this.drift.set(0, 0, 0);
    this.ground = null;
    this.heading = heading;
    this.crouching = false;
    clearLeaps(this.leaps);
  }

  fits(spot: THREE.Vector3, colliders: readonly THREE.Box3[]): boolean {
    const box = new THREE.Box3(
      new THREE.Vector3(spot.x - HALF_WIDTH, spot.y + 0.05, spot.z - HALF_WIDTH),
      new THREE.Vector3(spot.x + HALF_WIDTH, spot.y + STAND_HEIGHT, spot.z + HALF_WIDTH),
    );
    return !colliders.some((collider) => this.overlaps(collider, box));
  }

  /** wishX/wishZ is the world-space direction to move in, already scaled to 0..1. */
  update(
    dt: number,
    wish: THREE.Vector2,
    sprint: boolean,
    crouch: boolean,
    takeJump: (window: number) => boolean,
    takeDive: () => boolean,
    colliders: readonly THREE.Box3[],
  ) {
    this.clock += dt;
    const now = this.clock;
    const { leaps, velocity } = this;
    settleLeaps(leaps, now);
    this.crouching = crouch || (this.crouching && this.blocked(colliders, STAND_HEIGHT));
    if (this.onGround && !diving(leaps, now)) {
      velocity.add(this.drift);
      this.drift.set(0, 0, 0);
    }
    if (takeDive() && this.onGround && !leaping(leaps, now)) {
      this.heading = startDive(leaps, now, wish, this.heading, velocity, this.speed);
      this.takeOff(DIVE_LIFT);
    }
    if (diveVelocity(leaps, now, this.lunge)) {
      velocity.x = this.lunge.x;
      velocity.z = this.lunge.z;
    } else if (gettingUp(leaps, now)) {
      if (this.onGround) velocity.set(0, velocity.y, 0);
    } else this.walk(dt, wish, sprint);

    this.sinceGround = this.onGround ? 0 : this.sinceGround + dt;
    if (!leaping(leaps, now) && this.sinceGround < COYOTE_TIME && takeJump(JUMP_WINDOW)) {
      startJump(leaps, now);
      this.takeOff(JUMP_LIFT);
    }

    const horizontal = Math.max(Math.abs(velocity.x + this.drift.x), Math.abs(velocity.z + this.drift.z)) * dt;
    const steps = Math.max(1, Math.ceil(horizontal / MAX_STEP));
    for (let n = 0; n < steps; n++) {
      this.moveAxis('x', ((velocity.x + this.drift.x) * dt) / steps, colliders);
      this.moveAxis('z', ((velocity.z + this.drift.z) * dt) / steps, colliders);
    }
    const rise = (velocity.y - 0.5 * GRAVITY * dt) * dt;
    velocity.y -= GRAVITY * dt;
    this.moveVertical(rise, colliders);
    if (this.onGround) landJump(leaps, now);
  }

  private walk(dt: number, wish: THREE.Vector2, sprint: boolean) {
    const { velocity } = this;
    const speed = (this.crouching ? CROUCH_SPEED : sprint ? SPRINT_SPEED : WALK_SPEED) * runSpeedFactor(this.speed);
    const blend = Math.min(1, (this.onGround ? 14 : 4) * dt);
    velocity.x += (wish.x * speed - velocity.x) * blend;
    velocity.z += (wish.y * speed - velocity.z) * blend;
    if (wish.lengthSq() > 0.01) {
      const target = Math.atan2(wish.x, wish.y);
      const delta = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
      this.heading += delta * Math.min(1, dt * 12);
    }
  }

  private takeOff(lift: number) {
    this.velocity.y = lift;
    this.onGround = false;
    this.sinceGround = COYOTE_TIME;
  }

  /** Moves with whatever is underfoot, still colliding with the world; `turn` also swings the heading and own velocity. */
  ride(dx: number, dy: number, dz: number, turn: number, colliders: readonly THREE.Box3[]) {
    this.position.y += dy;
    this.moveAxis('x', dx, colliders);
    this.moveAxis('z', dz, colliders);
    this.heading += turn;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const { x, z } = this.velocity;
    this.velocity.x = x * c + z * s;
    this.velocity.z = -x * s + z * c;
  }

  private bounds(height = this.height): THREE.Box3 {
    const { x, y, z } = this.position;
    this.box.min.set(x - HALF_WIDTH, y, z - HALF_WIDTH);
    this.box.max.set(x + HALF_WIDTH, y + height, z + HALF_WIDTH);
    return this.box;
  }

  private overlaps(collider: THREE.Box3, box: THREE.Box3): boolean {
    return (
      box.max.x > collider.min.x + SKIN &&
      box.min.x < collider.max.x - SKIN &&
      box.max.z > collider.min.z + SKIN &&
      box.min.z < collider.max.z - SKIN &&
      box.max.y > collider.min.y + SKIN &&
      box.min.y < collider.max.y - SKIN
    );
  }

  private blocked(colliders: readonly THREE.Box3[], height: number): boolean {
    const box = this.bounds(height);
    return colliders.some((collider) => this.overlaps(collider, box));
  }

  private moveAxis(axis: 'x' | 'z', distance: number, colliders: readonly THREE.Box3[]) {
    if (distance === 0) return;
    this.position[axis] += distance;
    for (const collider of colliders) {
      const box = this.bounds();
      if (!this.overlaps(collider, box)) continue;
      const rise = collider.max.y - this.position.y;
      if (rise <= STEP_HEIGHT && (this.onGround || this.velocity.y <= 0)) {
        const lifted = this.position.y;
        this.position.y = collider.max.y;
        if (!this.blocked(colliders, this.height)) continue;
        this.position.y = lifted;
      }
      const center = (collider.min[axis] + collider.max[axis]) / 2;
      this.position[axis] = this.position[axis] < center ? collider.min[axis] - HALF_WIDTH - SKIN : collider.max[axis] + HALF_WIDTH + SKIN;
      this.velocity[axis] = 0;
      this.drift[axis] = 0;
    }
  }

  /** Stands on a slope under the feet, stepping up onto it or, when walking down it, staying on it. */
  private onSlope(grounded: boolean) {
    const { position } = this;
    const floor = this.surface?.(position.x, position.z, position.y + STEP_HEIGHT) ?? -Infinity;
    if (floor === -Infinity || (this.onGround && floor <= position.y)) return;
    if (floor < position.y - (grounded ? STEP_HEIGHT : 0)) return;
    position.y = floor;
    this.velocity.y = 0;
    this.onGround = true;
    this.ground = null;
  }

  private moveVertical(distance: number, colliders: readonly THREE.Box3[]) {
    const grounded = this.onGround;
    this.position.y += distance;
    this.onGround = false;
    this.ground = null;
    for (const collider of colliders) {
      const box = this.bounds();
      if (!this.overlaps(collider, box)) continue;
      if (distance <= 0) {
        this.position.y = collider.max.y;
        this.onGround = true;
        this.ground = collider;
      } else {
        this.position.y = collider.min.y - this.height - SKIN;
      }
      this.velocity.y = 0;
    }
    if (this.surface && distance <= 0) this.onSlope(grounded);
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.velocity.y = 0;
      this.onGround = true;
      this.ground = null;
    }
  }
}
