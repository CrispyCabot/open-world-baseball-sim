import * as THREE from 'three';
import { CORE_BLOCKS, FIRST_BLOCK, LAST_BLOCK, LANE_OFFSET, roadCenter } from './layout.js';
import { createRandom, pick, type Random } from './random.js';
import { FIRE_AT, SMOKE_AT } from './vehicles/damage.js';
import { vehicleSpec } from './vehicles/kinds.js';
import { distanceToRect } from './vehicles/rectMath.js';
import { Vehicle } from './vehicles/Vehicle.js';
import type { VehicleKind } from './vehicles/VehicleSpec.js';

const CRUISE_SPEED = 9;
const LIMP_SPEED = 6;
const STOP_DISTANCE = 6;
/** A jolt bigger than this (m/s) knocks a car off its route and hands it to the crash physics. */
const KNOCK_DV = 0.5;
const SETTLE = 2.5;
const REJOIN_DISTANCE = 3.5;
const GIVE_UP = 40;
const WRECK_CLEAR = 25;
const CLEAR_DISTANCE = 70;
const HIJACK_REACH = 1.6;
const HIJACK_SPEED = 3;
const KINDS: VehicleKind[] = ['sedan', 'sedan', 'suv', 'suv', 'pickup', 'boxTruck', 'bus'];

class MovingCar {
  readonly vehicle: Vehicle;
  readonly position = new THREE.Vector3();
  readonly direction = new THREE.Vector3();
  speed = CRUISE_SPEED;
  knocked = false;
  /** Seconds it has sat knocked off the road with no way back onto it. */
  stranded = 0;
  private still = 0;
  private target = 0;
  private heading = 0;
  private readonly offset = new THREE.Vector2();
  private readonly projected = new THREE.Vector3();
  private readonly segment = new THREE.Vector3();

  constructor(
    kind: VehicleKind,
    random: Random,
    readonly route: THREE.Vector3[],
    start: number,
  ) {
    const spec = vehicleSpec(kind);
    this.vehicle = new Vehicle(spec, pick(random, spec.colors));
    this.vehicle.build(false);
    this.vehicle.cruising = true;
    this.target = start % route.length;
    const previous = route[(this.target + route.length - 1) % route.length];
    const next = route[this.target];
    if (!previous || !next) throw new Error('route needs points');
    this.position.lerpVectors(previous, next, 0.5);
    this.direction.subVectors(next, previous).normalize();
    this.heading = Math.atan2(this.direction.x, this.direction.z);
    this.vehicle.setPose(this.position.x, this.position.z, this.heading);
  }

  get length(): number {
    return this.vehicle.spec.length;
  }

  /** True when a point sits in this car's lane just ahead of its bumper. */
  ahead(x: number, z: number, distance: number): boolean {
    const dx = x - this.position.x;
    const dz = z - this.position.z;
    const along = dx * this.direction.x + dz * this.direction.z - this.length / 2;
    const across = Math.abs(dx * -this.direction.z + dz * this.direction.x);
    return along > -0.5 && along < distance && across < this.vehicle.spec.width / 2 + 1.1;
  }

  update(dt: number, mustStop: boolean) {
    const { vehicle } = this;
    if (!this.knocked && (vehicle.jolt > KNOCK_DV || vehicle.wrecked || vehicle.burning)) this.knock();
    vehicle.jolt = 0;
    if (this.knocked) {
      this.drift(dt);
      return;
    }
    const cruise = vehicle.damage >= SMOKE_AT ? LIMP_SPEED : CRUISE_SPEED;
    const desired = mustStop ? 0 : cruise;
    this.speed += Math.sign(desired - this.speed) * Math.min(Math.abs(desired - this.speed), (mustStop ? 22 : 6) * dt);

    let travel = this.speed * dt;
    while (travel > 0) {
      const next = this.route[this.target];
      if (!next) break;
      const remaining = this.position.distanceTo(next);
      if (remaining > travel) {
        this.position.addScaledVector(this.direction.subVectors(next, this.position).normalize(), travel);
        break;
      }
      this.position.copy(next);
      travel -= remaining;
      this.target = (this.target + 1) % this.route.length;
      const following = this.route[this.target];
      if (following) this.direction.subVectors(following, this.position).normalize();
    }

    const heading = Math.atan2(this.direction.x, this.direction.z);
    this.heading += Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading)) * Math.min(1, dt * 6);
    this.offset.multiplyScalar(Math.exp(-1.5 * dt));
    vehicle.setPose(this.position.x + this.offset.x, this.position.z + this.offset.y, this.heading);
    vehicle.speed = this.speed;
    vehicle.slip = 0;
    vehicle.spin = 0;
    vehicle.yawRate = 0;
  }

  private knock() {
    this.knocked = true;
    this.vehicle.cruising = false;
    this.still = 0;
    this.stranded = 0;
  }

  /** Off the route the crash physics moves it; once it has stopped it pulls back into its lane if it can. */
  private drift(dt: number) {
    const { vehicle } = this;
    this.position.set(vehicle.x, 0, vehicle.z);
    this.still = vehicle.moving ? 0 : this.still + dt;
    if (this.still < SETTLE) return;
    if (vehicle.wrecked || vehicle.burning || vehicle.damage >= FIRE_AT || !this.rejoin()) this.stranded += dt;
  }

  private rejoin(): boolean {
    const { vehicle, route } = this;
    const fx = Math.sin(vehicle.heading);
    const fz = Math.cos(vehicle.heading);
    let best = REJOIN_DISTANCE;
    let found = -1;
    for (let k = 0; k < route.length; k++) {
      const a = route[(k + route.length - 1) % route.length];
      const b = route[k];
      if (!a || !b) continue;
      this.segment.subVectors(b, a);
      const length = this.segment.length();
      this.segment.divideScalar(length);
      if (fx * this.segment.x + fz * this.segment.z < 0.75) continue;
      const t = THREE.MathUtils.clamp((vehicle.x - a.x) * this.segment.x + (vehicle.z - a.z) * this.segment.z, 0, length - 0.5);
      const distance = Math.hypot(a.x + this.segment.x * t - vehicle.x, a.z + this.segment.z * t - vehicle.z);
      if (distance < best) {
        best = distance;
        found = k;
        this.projected.copy(a).addScaledVector(this.segment, t);
        this.direction.copy(this.segment);
      }
    }
    if (found < 0) return false;
    this.target = found;
    this.position.copy(this.projected);
    this.heading = vehicle.heading;
    this.offset.set(vehicle.x - this.projected.x, vehicle.z - this.projected.z);
    this.speed = 0;
    this.knocked = false;
    vehicle.stop();
    vehicle.cruising = true;
    return true;
  }
}

/** The corners of a rectangular loop by road index, north-west first and clockwise. */
function rectangle(west: number, east: number, north: number, south: number): [number, number][] {
  return [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ];
}

/**
 * The core's edge loop. Its south side keeps clear of every road the stadium takes as it grows, going round by the
 * city's southern edge road past the deep center field plots Space Leagues builds on.
 */
const EDGE_LOOP: [number, number][] = [
  [0, 0],
  [CORE_BLOCKS, 0],
  [CORE_BLOCKS, CORE_BLOCKS],
  [CORE_BLOCKS - 1, CORE_BLOCKS],
  [CORE_BLOCKS - 1, LAST_BLOCK + 1],
  [0, LAST_BLOCK + 1],
];

/** A loop of road center lines through corners given by road index, offset into the right-hand lane for its direction. */
function loop(roads: [number, number][], clockwise: boolean): THREE.Vector3[] {
  const corners = roads.map(([x, z]) => new THREE.Vector3(roadCenter(x), 0, roadCenter(z)));
  if (!clockwise) corners.reverse();
  const right = (from: THREE.Vector3, to: THREE.Vector3) => {
    const d = new THREE.Vector3().subVectors(to, from).normalize();
    return new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(LANE_OFFSET);
  };
  return corners.map((corner, index) => {
    const previous = corners[(index + corners.length - 1) % corners.length] ?? corner;
    const next = corners[(index + 1) % corners.length] ?? corner;
    return corner.clone().add(right(previous, corner)).add(right(corner, next));
  });
}

export class Traffic {
  readonly group = new THREE.Group();
  readonly vehicles: Vehicle[] = [];
  private readonly cars: MovingCar[] = [];
  private readonly random = createRandom(77);

  constructor() {
    const routes: [[number, number][], number][] = [
      [EDGE_LOOP, 3],
      [rectangle(1, CORE_BLOCKS - 1, 1, 3), 2],
      [rectangle(2, 3, 2, 3), 1],
      [rectangle(FIRST_BLOCK, LAST_BLOCK + 1, FIRST_BLOCK, LAST_BLOCK + 1), 4],
    ];
    for (const [roads, count] of routes) {
      for (const clockwise of [true, false]) {
        const route = loop(roads, clockwise);
        for (let n = 0; n < count; n++) this.add(new MovingCar(pick(this.random, KINDS), this.random, route, n + (clockwise ? 0 : 2)));
      }
    }
  }

  get colliders(): THREE.Box3[] {
    return this.cars.flatMap((car) => car.vehicle.colliders);
  }

  /** obstacles are ground points (x, z) that cars must not drive into; viewer is where the player is. */
  update(dt: number, obstacles: readonly THREE.Vector2[], viewer: THREE.Vector3) {
    for (const car of this.cars) {
      const blocked =
        obstacles.some((point) => car.ahead(point.x, point.y, STOP_DISTANCE)) ||
        this.cars.some((other) => other !== car && car.ahead(other.position.x, other.position.z, other.length / 2 + 3));
      car.update(dt, blocked);
    }
    this.cars.forEach((car, index) => {
      const { vehicle } = car;
      const done = (vehicle.wrecked && vehicle.wreckTime > WRECK_CLEAR) || car.stranded > GIVE_UP;
      if (done && Math.hypot(vehicle.x - viewer.x, vehicle.z - viewer.z) > CLEAR_DISTANCE) this.replace(index, viewer);
    });
  }

  /** The traffic vehicle whose cab the player is close enough to climb into: stopped or crawling, and still running. */
  nearest(x: number, z: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestDistance = HIJACK_REACH;
    for (const { vehicle } of this.cars) {
      if (vehicle.wrecked || vehicle.burning || Math.abs(vehicle.speed) > HIJACK_SPEED || Math.abs(vehicle.x - x) > 10 || Math.abs(vehicle.z - z) > 10) continue;
      const distance = distanceToRect(vehicle.cabRect, x, z);
      if (distance < bestDistance) {
        best = vehicle;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Hands a traffic vehicle over to whoever stole it, with a model whose wheels turn, and puts a fresh car on its loop out of sight. */
  hijack(vehicle: Vehicle, viewer: THREE.Vector3): boolean {
    const index = this.cars.findIndex((car) => car.vehicle === vehicle);
    if (index < 0) return false;
    this.replace(index, viewer, true);
    if (this.cars[index]?.vehicle === vehicle) return false;
    vehicle.dispose();
    vehicle.cruising = false;
    vehicle.stop();
    vehicle.build(true);
    return true;
  }

  private add(car: MovingCar, index = this.cars.length) {
    this.cars[index] = car;
    this.vehicles[index] = car.vehicle;
    if (car.vehicle.object) this.group.add(car.vehicle.object);
  }

  /** Swaps a wreck or a stranded car for a fresh one on a stretch of its loop out of the player's sight; a stolen one goes anywhere free. */
  private replace(index: number, viewer: THREE.Vector3, stolen = false) {
    const old = this.cars[index];
    if (!old) return;
    const { route } = old;
    for (const reach of stolen ? [CLEAR_DISTANCE, 0] : [CLEAR_DISTANCE]) {
      for (let side = 0; side < route.length; side++) {
        const a = route[(side + route.length - 1) % route.length];
        const b = route[side];
        if (!a || !b) continue;
        const x = (a.x + b.x) / 2;
        const z = (a.z + b.z) / 2;
        if (Math.hypot(x - viewer.x, z - viewer.z) < reach) continue;
        if (this.cars.some((car) => car !== old && Math.hypot(car.position.x - x, car.position.z - z) < 16)) continue;
        if (stolen) old.vehicle.object?.removeFromParent();
        else old.vehicle.dispose();
        this.add(new MovingCar(pick(this.random, KINDS), this.random, route, side), index);
        return;
      }
    }
  }
}
