import * as THREE from 'three';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { Drive } from '../vehicles/Drive.js';
import type { Vehicle } from '../vehicles/Vehicle.js';

const BRAKING = 20;
const STUCK_AFTER = 1.1;
const REVERSE_FOR = 1.0;
/** Metres either side a rival swings out to pass a slower car in its way. */
const PASS = 3;
/** Metres before a corner a rival comes back to the middle of the road. */
const CORNER_IN = 14;

function wrap(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** The fastest a car takes a corner that turns by this much, in metres per second, before the rival's pace. */
function cornerSpeed(turn: number): number {
  if (turn > 1.2) return 13;
  if (turn > 0.6) return 19;
  return turn > 0.25 ? 27 : 60;
}

/**
 * Drives a rival round a race course: pure pursuit along the course's crossings on its own line, its pace setting how
 * hard it accelerates and how fast it takes corners, swinging out past a slower car ahead, and backing off to try again when stuck.
 */
export class RaceDriver {
  readonly control: Drive = { throttle: 0, steer: 0, handbrake: false, boost: false };
  /** The course leg the car is on: from path[leg - 1] to path[leg]. */
  private leg = 1;
  private stuck = 0;
  private reversing = 0;
  private readonly aim = new THREE.Vector2();

  constructor(
    private readonly path: readonly GroundPoint[],
    private readonly pace: number,
    private readonly line: number,
  ) {}

  /** Brakes to a stand and waits, wheels straight: on the grid before the green and after the finish. */
  hold(car: Vehicle) {
    const { control } = this;
    control.steer = 0;
    control.handbrake = Math.abs(car.speed) < 0.5;
    control.throttle = car.speed > 0.5 ? -1 : car.speed < -0.5 ? 1 : 0;
    this.stuck = 0;
    this.reversing = 0;
  }

  update(dt: number, car: Vehicle, others: readonly Vehicle[]) {
    const { control } = this;
    control.handbrake = false;
    this.advance(car);
    if (this.reversing > 0) {
      this.reversing -= dt;
      control.throttle = -1;
      control.steer = this.aimError(car) > 0 ? 1 : -1;
      return;
    }
    const target = this.follow(car, others);
    const error = this.aimError(car);
    const speed = car.speed;
    control.steer = THREE.MathUtils.clamp(-error * (speed < 0 ? -2 : 2.4), -1, 1);
    const allowed = Math.abs(error) > 1.1 ? Math.min(target, 9) : target;
    control.throttle = speed < allowed - 1 ? Math.min(1, this.pace) : speed > allowed + 1.5 ? -1 : 0.3;
    this.stuck = control.throttle > 0.5 && Math.abs(speed) < 1 ? this.stuck + dt : 0;
    if (this.stuck > STUCK_AFTER) {
      this.stuck = 0;
      this.reversing = REVERSE_FOR;
    }
  }

  /** Moves on to the next leg once the car is nearer it than the one it was on. */
  private advance(car: Vehicle) {
    while (this.leg < this.path.length - 1 && this.offLeg(car, this.leg + 1) <= this.offLeg(car, this.leg)) this.leg++;
  }

  private offLeg(car: Vehicle, leg: number): number {
    const a = this.path[leg - 1];
    const b = this.path[leg];
    if (!a || !b) return Infinity;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = THREE.MathUtils.clamp(((car.x - a.x) * dx + (car.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(a.x + dx * t - car.x, a.z + dz * t - car.z);
  }

  /** Puts the aim ahead on the course and returns the speed the corners ahead allow. */
  private follow(car: Vehicle, others: readonly Vehicle[]): number {
    const { path } = this;
    const a = path[this.leg - 1];
    const b = path[this.leg];
    if (!a || !b) return 0;
    const legLength = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const t = THREE.MathUtils.clamp(((car.x - a.x) * (b.x - a.x) + (car.z - a.z) * (b.z - a.z)) / (legLength * legLength), 0, 1);
    let reach = 6 + 0.5 * Math.max(0, car.speed);
    let leg = this.leg;
    let along = t * legLength;
    for (;;) {
      const from = path[leg - 1];
      const to = path[leg];
      if (!from || !to) break;
      const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
      if (along + reach <= length || leg === path.length - 1) {
        const at = Math.min(length, along + reach);
        const dx = (to.x - from.x) / length;
        const dz = (to.z - from.z) / length;
        const line = this.lineAt(car, others, length - at, dx, dz);
        this.aim.set(from.x + dx * at + dz * line, from.z + dz * at - dx * line);
        break;
      }
      reach -= length - along;
      along = 0;
      leg++;
    }
    let allowed = Infinity;
    let distance = (1 - t) * legLength;
    for (let n = this.leg; n < path.length - 1; n++) {
      const before = path[n - 1];
      const corner = path[n];
      const after = path[n + 1];
      if (!before || !corner || !after) continue;
      if (n > this.leg) distance += Math.hypot(corner.x - before.x, corner.z - before.z);
      if (distance > 90) break;
      const turn = Math.abs(wrap(Math.atan2(after.x - corner.x, after.z - corner.z) - Math.atan2(corner.x - before.x, corner.z - before.z)));
      const speed = cornerSpeed(turn) * this.pace;
      allowed = Math.min(allowed, Math.sqrt(speed * speed + 2 * BRAKING * Math.max(0, distance - 4)));
    }
    return allowed;
  }

  /** The rival's own line, back to the middle near a corner, or out to one side past a slower car close ahead. */
  private lineAt(car: Vehicle, others: readonly Vehicle[], toCorner: number, dx: number, dz: number): number {
    const own = toCorner < CORNER_IN ? 0 : this.line;
    for (const other of others) {
      if (other === car) continue;
      const ox = other.x - car.x;
      const oz = other.z - car.z;
      const ahead = ox * dx + oz * dz;
      if (ahead < 2 || ahead > 18 || other.speed > car.speed - 1) continue;
      const across = ox * dz - oz * dx;
      if (Math.abs(across - own) < 2.4) return across > 0 ? -PASS : PASS;
    }
    return own;
  }

  /** Heading error to the aim: positive when it lies to the left. */
  private aimError(car: Vehicle): number {
    return wrap(Math.atan2(this.aim.x - car.x, this.aim.y - car.z) - car.heading);
  }
}
