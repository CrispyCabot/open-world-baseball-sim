import * as THREE from 'three';
import { LANE_OFFSET } from '../layout.js';
import { findRoute } from '../navigation/findRoute.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { RoadGraph } from '../navigation/RoadGraph.js';
import type { Drive } from '../vehicles/Drive.js';
import type { Vehicle } from '../vehicles/Vehicle.js';

const REPLAN = 0.8;
const BRAKING = 20;
const STUCK_AFTER = 1.1;
const REVERSE_FOR = 1.0;
const ARRIVED = 6;
/** Metres beside the player a flanking car aims for, and how close another police car has to be before it steers clear. */
const FLANK = 3.5;
const ROOM = 8;

function wrap(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** The fastest a car takes a corner that turns by this much, in metres per second. */
function cornerSpeed(turn: number): number {
  if (turn > 1.2) return 11;
  if (turn > 0.6) return 16;
  return turn > 0.25 ? 24 : 40;
}

/**
 * Drives a police car at its goal: along the road grid's quickest route, in the right lane, braking for corners and
 * passing slow traffic on the left; straight at it once in sight and close, ramming a car. Backs off and retries when stuck.
 */
export class PoliceDriver {
  readonly control: Drive = { throttle: 0, steer: 0, handbrake: false, boost: false };
  private route: GroundPoint[] = [];
  private sincePlan: number;
  /** Metres of road the last plan took to the goal, for telling when it is quicker to get out and run. */
  routeLength = 0;
  private stuck = 0;
  private reversing = 0;
  private readonly aim = new THREE.Vector2();

  /** stagger, 0 to 1, spreads the first plan over the replan period so a whole force never plans in one frame. */
  constructor(stagger = 0) {
    this.sincePlan = REPLAN * (1 - stagger);
  }

  /** Plans again on the next update, after the goal jumps somewhere new. */
  replan() {
    this.sincePlan = REPLAN;
  }

  /** True once the car is near the end of its route. */
  arrived(car: Vehicle, goal: GroundPoint): boolean {
    return Math.hypot(goal.x - car.x, goal.z - car.z) < ARRIVED;
  }

  /** Brakes to a stand and waits, wheels straight. */
  hold(car: Vehicle) {
    const { control } = this;
    control.steer = 0;
    control.handbrake = false;
    control.throttle = car.speed > 0.5 ? -1 : car.speed < -0.5 ? 1 : 0;
    this.stuck = 0;
    this.reversing = 0;
  }

  /** side, -1 to 1, is which side of the player a car in sight comes up on, so two cars in pursuit do not pile into each other; pace caps the speed. */
  update(dt: number, car: Vehicle, goal: GroundPoint, lead: GroundPoint, direct: boolean, graph: RoadGraph, others: readonly Vehicle[], side = 0, pace = Infinity) {
    const { control } = this;
    control.handbrake = false;
    if (this.reversing > 0) {
      this.reversing -= dt;
      control.throttle = -1;
      control.steer = this.aimError(car, goal) > 0 ? 1 : -1;
      return;
    }
    this.sincePlan += dt;
    if (!direct && this.sincePlan >= REPLAN) {
      this.sincePlan = 0;
      const route = findRoute(graph, { x: car.x, z: car.z }, goal);
      this.route = route?.points ?? [];
      this.routeLength = route?.length ?? 0;
    }
    const speed = car.speed;
    let target = 40;
    if (direct) {
      const distance = Math.hypot(goal.x - car.x, goal.z - car.z);
      const ahead = distance < 12 ? 0 : Math.min(1.2, distance / Math.max(12, speed));
      this.aim.set(goal.x + lead.x * ahead, goal.z + lead.z * ahead);
      const pace = Math.hypot(lead.x, lead.z);
      if (side !== 0 && distance > 14 && pace > 3) {
        this.aim.x -= (lead.z / pace) * side * FLANK;
        this.aim.y += (lead.x / pace) * side * FLANK;
      }
      this.makeRoom(car, others);
      target = distance < 10 ? 30 : 40;
    } else target = this.follow(car, others);

    const error = this.aimError(car, { x: this.aim.x, z: this.aim.y });
    if (Math.abs(error) > 2.2 && speed < 5 && !direct) {
      this.reversing = REVERSE_FOR * 0.7;
      return;
    }
    control.steer = THREE.MathUtils.clamp(-error * (speed < 0 ? -2 : 2.4), -1, 1);
    if (Math.abs(error) > 1.1) target = Math.min(target, 9);
    target = Math.min(target, pace);
    control.throttle = speed < target - 1 ? 1 : speed > target + 1.5 ? -1 : 0.3;

    this.stuck = control.throttle > 0.5 && Math.abs(speed) < 1 ? this.stuck + dt : 0;
    if (this.stuck > STUCK_AFTER) {
      this.stuck = 0;
      this.reversing = REVERSE_FOR;
    }
  }

  /** Pushes the aim away from other police cars close by, so cars going straight at the player fan out round them. */
  private makeRoom(car: Vehicle, others: readonly Vehicle[]) {
    for (const other of others) {
      if (other === car || other.spec.kind !== 'police') continue;
      const dx = car.x - other.x;
      const dz = car.z - other.z;
      const apart = Math.hypot(dx, dz);
      if (apart < 0.1 || apart > ROOM) continue;
      const push = ((ROOM - apart) / apart) * 0.9;
      this.aim.x += dx * push;
      this.aim.y += dz * push;
    }
  }

  /** Heading error to a point: positive when it lies to the left. */
  private aimError(car: Vehicle, point: GroundPoint): number {
    return wrap(Math.atan2(point.x - car.x, point.z - car.z) - car.heading);
  }

  /** Picks the point to steer at along the route and returns the speed the next corner allows. */
  private follow(car: Vehicle, others: readonly Vehicle[]): number {
    const route = this.route;
    if (route.length < 2) {
      const last = route[route.length - 1];
      this.aim.set(last?.x ?? car.x, last?.z ?? car.z);
      return 12;
    }
    let best = 0;
    let bestDistance = Infinity;
    let bestT = 0;
    for (let n = 1; n < route.length; n++) {
      const a = route[n - 1];
      const b = route[n];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = dx * dx + dz * dz || 1;
      const t = THREE.MathUtils.clamp(((car.x - a.x) * dx + (car.z - a.z) * dz) / length, 0, 1);
      const distance = Math.hypot(a.x + dx * t - car.x, a.z + dz * t - car.z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = n;
        bestT = t;
      }
    }
    const blocked = this.blocked(car, others);
    let reach = 6 + 0.5 * Math.max(0, car.speed);
    let segment = best;
    let t = bestT;
    for (;;) {
      const a = route[segment - 1];
      const b = route[segment];
      if (!a || !b) break;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const left = length * (1 - t);
      if (left >= reach || segment === route.length - 1) {
        const along = Math.min(1, t + reach / Math.max(length, 0.01));
        const dx = (b.x - a.x) / Math.max(length, 0.01);
        const dz = (b.z - a.z) / Math.max(length, 0.01);
        const lane = segment === 1 || segment === route.length - 1 ? 0 : blocked ? -LANE_OFFSET : LANE_OFFSET;
        this.aim.set(a.x + (b.x - a.x) * along - dz * lane, a.z + (b.z - a.z) * along + dx * lane);
        break;
      }
      reach -= left;
      segment++;
      t = 0;
    }
    let allowed = 40;
    let distance = 0;
    for (let n = best; n < route.length - 1; n++) {
      const a = route[n - 1];
      const b = route[n];
      const c = route[n + 1];
      if (!a || !b || !c) continue;
      distance += n === best ? Math.hypot(b.x - car.x, b.z - car.z) : Math.hypot(b.x - a.x, b.z - a.z);
      if (distance > 80) break;
      const turn = Math.abs(wrap(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z)));
      const corner = cornerSpeed(turn);
      allowed = Math.min(allowed, Math.sqrt(corner * corner + 2 * BRAKING * Math.max(0, distance - 4)));
    }
    const end = route[route.length - 1];
    if (end) allowed = Math.min(allowed, Math.sqrt(36 + 2 * BRAKING * Math.hypot(end.x - car.x, end.z - car.z)));
    return blocked ? Math.min(allowed, 22) : allowed;
  }

  /** Something slow sits in the right lane just ahead. */
  private blocked(car: Vehicle, others: readonly Vehicle[]): boolean {
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    for (const other of others) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dz = other.z - car.z;
      const along = dx * fx + dz * fz;
      if (along < 2 || along > 18) continue;
      const across = dx * -fz + dz * fx;
      if (across > -0.5 && across < LANE_OFFSET + 2.5 && Math.abs(other.speed) < car.speed) return true;
    }
    return false;
  }
}
