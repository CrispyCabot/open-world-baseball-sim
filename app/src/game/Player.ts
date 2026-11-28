import * as THREE from 'three';

const HALF_WIDTH = 0.3;
const STAND_HEIGHT = 1.85;
const CROUCH_HEIGHT = 1.15;
const STEP_HEIGHT = 0.45;
const GRAVITY = 26;
const JUMP_SPEED = 9;
const COYOTE_TIME = 0.1;
const JUMP_BUFFER = 0.15;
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
  /** Multiplies every walking, sprinting and crouching speed; set from the Speed stat. */
  speedScale = 1;
  private sinceGround = 0;
  private readonly box = new THREE.Box3();

  constructor(spawn: THREE.Vector3) {
    this.position = spawn.clone();
  }

  get height(): number {
    return this.crouching ? CROUCH_HEIGHT : STAND_HEIGHT;
  }

  placeAt(spot: THREE.Vector3, heading = this.heading) {
    this.position.copy(spot);
    this.velocity.set(0, 0, 0);
    this.drift.set(0, 0, 0);
    this.ground = null;
    this.heading = heading;
    this.crouching = false;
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
    colliders: readonly THREE.Box3[],
  ) {
    this.crouching = crouch || (this.crouching && this.blocked(colliders, STAND_HEIGHT));
    if (this.onGround) {
      this.velocity.add(this.drift);
      this.drift.set(0, 0, 0);
    }
    const speed = (this.crouching ? CROUCH_SPEED : sprint ? SPRINT_SPEED : WALK_SPEED) * this.speedScale;
    const accel = this.onGround ? 14 : 4;
    const blend = Math.min(1, accel * dt);
    this.velocity.x += (wish.x * speed - this.velocity.x) * blend;
    this.velocity.z += (wish.y * speed - this.velocity.z) * blend;
    if (wish.lengthSq() > 0.01) {
      const target = Math.atan2(wish.x, wish.y);
      const delta = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
      this.heading += delta * Math.min(1, dt * 12);
    }

    this.sinceGround = this.onGround ? 0 : this.sinceGround + dt;
    if (this.sinceGround < COYOTE_TIME && takeJump(JUMP_BUFFER)) {
      this.velocity.y = this.crouching ? JUMP_SPEED * 0.75 : JUMP_SPEED;
      this.onGround = false;
      this.sinceGround = COYOTE_TIME;
    }
    this.velocity.y -= GRAVITY * dt;

    this.moveAxis('x', (this.velocity.x + this.drift.x) * dt, colliders);
    this.moveAxis('z', (this.velocity.z + this.drift.z) * dt, colliders);
    this.moveVertical(this.velocity.y * dt, colliders);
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

  private moveVertical(distance: number, colliders: readonly THREE.Box3[]) {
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
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.velocity.y = 0;
      this.onGround = true;
      this.ground = null;
    }
  }
}
