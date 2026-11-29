import * as THREE from 'three';
import { pick, type Random } from '../random.js';
import { FIRE_AT, SMOKE_AT } from '../vehicles/damage.js';
import type { Fleet } from '../vehicles/Fleet.js';
import { vehicleSpec } from '../vehicles/kinds.js';
import type { Rect } from '../vehicles/Rect.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import type { VehicleKind } from '../vehicles/VehicleSpec.js';
import type { Lane } from './Lane.js';
import { PULL_OVER, PullOver } from './PullOver.js';
import { TRAFFIC } from './tuning.js';

const front = new THREE.Vector3();
const rear = new THREE.Vector3();
const spot = new THREE.Vector3();
const scratch: Rect = { x: 0, z: 0, hx: 0, hz: 0, heading: 0 };
let made = 0;

/** One car in traffic: where it is round its lane, how fast it goes, and what its planner decided this frame. */
export class MovingCar {
  readonly vehicle: Vehicle;
  /** Order of creation, which settles a tie at a junction the same way for both cars. */
  readonly id = made++;
  /** Metres round the lane. */
  s: number;
  speed = TRAFFIC.cruiseSpeed;
  knocked = false;
  /** Seconds it has sat knocked off the road with no way back onto it. */
  stranded = 0;
  pulling: PullOver | null = null;
  parked = false;
  /** Seconds left taking a junction without giving way, after waiting too long. */
  bold = 0;
  /** Giving way this frame to a car that is not in its path yet, and for how many seconds it has stood still doing so. */
  yielding = false;
  giving = 0;
  /** Seconds it has stood in a ring of cars each blocking the next. */
  tangled = 0;
  /** Seconds left holding back after backing out of such a ring, which nothing waits on. */
  deferring = 0;
  /** Seconds a pull into the curb has been held up. */
  stalled = 0;
  /** The speed the planner allows this frame, and whether it has to stop at once. */
  allowed = TRAFFIC.cruiseSpeed;
  hard = false;
  /** Stopped by something standing in its path, which nothing should wait on. */
  held = false;
  /** Behind something standing in its path, so it could not clear a junction and gives way at it to anyone. */
  queued = false;
  /** What stands in its path, if anything. */
  blocker: Vehicle | null = null;
  /** Its body every yieldStep seconds ahead at its probe speed, and every lookStep metres along its path, grown by yieldMargin. */
  readonly future: Rect[] = [];
  readonly path: Rect[] = [];
  /** How many of path are worked out this frame; the rest are only worked out if a car has to give way. */
  pathKnown = 0;
  private still = 0;
  private readonly offset = new THREE.Vector2();

  constructor(
    kind: VehicleKind,
    random: Random,
    readonly lane: Lane,
    readonly line: number,
    s: number,
  ) {
    const spec = vehicleSpec(kind);
    this.vehicle = new Vehicle(spec, pick(random, spec.colors));
    this.vehicle.build(false);
    this.vehicle.cruising = true;
    this.s = lane.wrap(s);
    this.place();
  }

  get length(): number {
    return this.vehicle.spec.length;
  }

  get width(): number {
    return this.vehicle.spec.width;
  }

  /** The cruising speed its damage allows. */
  get cruise(): number {
    return this.vehicle.damage >= SMOKE_AT ? TRAFFIC.limpSpeed : TRAFFIC.cruiseSpeed;
  }

  /** Writes its body once it has driven travel metres further along its lane or into its spot, grown by side and stretched forward by gap. */
  footprint(travel: number, out: Rect, side: number, gap: number, grow = 0): Rect {
    if (!this.pulling) return this.onLane(this.s + travel, out, side, gap, grow, true);
    return this.shape(this.pulling.at(this.pulling.travelled + travel, spot), out, side, gap, grow);
  }

  /** Writes its body standing at s round its lane, with or without the sideways gap it is still easing away. */
  onLane(s: number, out: Rect, side: number, gap: number, grow: number, offset: boolean): Rect {
    const half = this.length * TRAFFIC.axleShare;
    this.lane.at(s + half, front);
    this.lane.at(s - half, rear);
    spot.addVectors(front, rear).multiplyScalar(0.5);
    if (offset) {
      spot.x += this.offset.x;
      spot.z += this.offset.y;
    }
    return this.shape(Math.atan2(front.x - rear.x, front.z - rear.z), out, side, gap, grow);
  }

  private shape(heading: number, out: Rect, side: number, gap: number, grow: number): Rect {
    out.heading = heading;
    out.hx = this.width / 2 + side + grow;
    out.hz = this.length / 2 + gap / 2 + grow;
    out.x = spot.x + Math.sin(heading) * (gap / 2);
    out.z = spot.z + Math.cos(heading) * (gap / 2);
    return out;
  }

  /** True when a point sits in its lane just ahead of the bumper. */
  ahead(x: number, z: number, distance: number): boolean {
    const { vehicle } = this;
    const fx = Math.sin(vehicle.heading);
    const fz = Math.cos(vehicle.heading);
    const dx = x - vehicle.x;
    const dz = z - vehicle.z;
    const along = dx * fx + dz * fz - this.length / 2;
    const across = Math.abs(dx * -fz + dz * fx);
    return along > -0.5 && along < distance && across < this.width / 2 + 1.1;
  }

  /** Starts pulling into the first free curb spot a little ahead on this street, if there is one before the corner. */
  tryParking(fleet: Fleet, others: readonly MovingCar[]): boolean {
    const { spec } = this.vehicle;
    if (this.knocked || this.vehicle.damage >= SMOKE_AT || spec.kind === 'bus' || this.offset.lengthSq() > 0.01) return false;
    const remaining = this.lane.toCorner(this.s);
    const start = new THREE.Vector3();
    const direction = this.lane.direction(this.lane.at(this.s, start), new THREE.Vector3());
    const heading = Math.atan2(direction.x, direction.z);
    for (const ahead of TRAFFIC.parkAhead) {
      if (remaining < ahead + spec.length / 2 + 8) break;
      const x = start.x + direction.x * ahead - direction.z * PULL_OVER;
      const z = start.z + direction.z * ahead + direction.x * PULL_OVER;
      if (others.some((other) => other.pulling?.claims(x, z, (spec.length + other.length) / 2 + 2.4)) || !fleet.spotFree(x, z, heading, spec.length, spec.width)) continue;
      this.pulling = new PullOver(start, direction, ahead);
      this.stalled = 0;
      return true;
    }
    return false;
  }

  /** Knocks it off its route when a crash jolted it, it touched another vehicle or it is on fire. */
  check() {
    const { vehicle } = this;
    if (!this.knocked && (vehicle.jolt > TRAFFIC.knockDv || vehicle.bumped || vehicle.wrecked || vehicle.burning)) this.knock();
    vehicle.jolt = 0;
    vehicle.bumped = false;
  }

  drive(dt: number) {
    if (this.knocked) return;
    const pulling = this.pulling;
    let desired = this.allowed;
    if (pulling) desired = Math.min(desired, Math.sqrt(2 * TRAFFIC.parkBrake * Math.max(0, pulling.left - 0.05)));
    const rate = desired > this.speed ? TRAFFIC.accelerate : this.hard ? TRAFFIC.emergencyBrake : TRAFFIC.brake;
    this.speed += Math.sign(desired - this.speed) * Math.min(Math.abs(desired - this.speed), rate * dt);
    if (pulling) {
      pulling.travelled = Math.min(pulling.length, pulling.travelled + this.speed * dt);
      if (pulling.left < 0.06 || (pulling.left < 0.6 && this.speed < 0.05)) this.parked = true;
      this.stalled = this.speed < 0.05 && !this.parked ? this.stalled + dt : 0;
    } else {
      this.s = this.lane.wrap(this.s + this.speed * dt);
      this.offset.multiplyScalar(Math.exp(-1.5 * dt));
    }
    this.place();
  }

  /** Off the route the crash physics moves it; once it has stopped it may try to pull back into its lane. */
  settled(dt: number): boolean {
    const { vehicle } = this;
    this.still = vehicle.moving ? 0 : this.still + dt;
    if (this.still < TRAFFIC.settle) return false;
    if (vehicle.wrecked || vehicle.burning || vehicle.damage >= FIRE_AT) {
      this.stranded += dt;
      return false;
    }
    return true;
  }

  /** Where round the lane it would pull back in from where it stands, or -1 when it is too far off or facing the wrong way. */
  rejoinSpot(): number {
    const { vehicle } = this;
    return this.lane.project(vehicle.x, vehicle.z, Math.sin(vehicle.heading), Math.cos(vehicle.heading), TRAFFIC.rejoinDistance);
  }

  /** Back onto its lane at s from where it stands, easing the sideways gap away as it drives. */
  rejoin(s: number) {
    const { vehicle } = this;
    this.s = this.lane.wrap(s);
    this.pulling = null;
    const lane = this.onLane(this.s, scratch, 0, 0, 0, false);
    this.offset.set(vehicle.x - lane.x, vehicle.z - lane.z);
    this.speed = 0;
    this.knocked = false;
    this.still = 0;
    this.stranded = 0;
    this.stalled = 0;
    vehicle.stop();
    vehicle.cruising = true;
    this.place();
  }

  private place() {
    const rect = this.footprint(0, scratch, 0, 0);
    const { vehicle } = this;
    vehicle.setPose(rect.x, rect.z, rect.heading);
    vehicle.speed = this.speed;
    vehicle.slip = 0;
    vehicle.spin = 0;
    vehicle.yawRate = 0;
  }

  private knock() {
    this.knocked = true;
    this.pulling = null;
    this.vehicle.cruising = false;
    this.still = 0;
    this.stranded = 0;
  }
}
