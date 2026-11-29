import * as THREE from 'three';
import { CORE_BLOCKS, FIRST_BLOCK, LAST_BLOCK, LANE_OFFSET, PARKING_OFFSET, roadCenter } from './layout.js';
import { createRandom, pick, type Random } from './random.js';
import type { TowTarget } from './streets/TowTarget.js';
import { FIRE_AT, SMOKE_AT } from './vehicles/damage.js';
import type { Fleet } from './vehicles/Fleet.js';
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
/** Chance per second that a car looks for a curb spot to park in. */
const PARK_CHANCE = 1 / 90;
const PARK_AHEAD = [16, 22, 28];
const PULL_OVER = PARKING_OFFSET - LANE_OFFSET;
/** Stuck behind other traffic this long, a car drives through it for a moment rather than jam a junction for good. */
const JAM_LIMIT = 4;
const JAM_GHOST = 1.5;
const REFILL_SECONDS = 1;
const SPAWN_CLEARANCE = 16;
/** Past the fog nothing shows, so cars further away are not drawn. */
const DRAW_DISTANCE = 300;

/** A straight pull from the lane into a curb spot, eased sideways and slowing to a stop at the end. */
class PullOver {
  travelled = 0;
  readonly right: THREE.Vector3;

  constructor(
    readonly start: THREE.Vector3,
    readonly direction: THREE.Vector3,
    readonly length: number,
  ) {
    this.right = new THREE.Vector3(-direction.z, 0, direction.x);
  }

  get left(): number {
    return this.length - this.travelled;
  }

  /** Whether a curb spot ahead of another car lies where this pull ends. */
  claims(x: number, z: number, reach: number): boolean {
    const ex = this.start.x + this.direction.x * this.length + this.right.x * PULL_OVER;
    const ez = this.start.z + this.direction.z * this.length + this.right.z * PULL_OVER;
    return Math.hypot(x - ex, z - ez) < reach;
  }

  /** Puts the car's point on the way into target and gives its heading off the lane's. */
  pose(target: THREE.Vector3): number {
    const u = THREE.MathUtils.clamp(this.travelled / this.length, 0, 1);
    const shift = PULL_OVER * u * u * (3 - 2 * u);
    target.copy(this.start).addScaledVector(this.direction, this.travelled).addScaledVector(this.right, shift);
    return -Math.atan((PULL_OVER * 6 * u * (1 - u)) / this.length);
  }
}

class MovingCar {
  readonly vehicle: Vehicle;
  readonly position = new THREE.Vector3();
  readonly direction = new THREE.Vector3();
  speed = CRUISE_SPEED;
  knocked = false;
  /** Seconds it has sat knocked off the road with no way back onto it. */
  stranded = 0;
  pulling: PullOver | null = null;
  parked = false;
  jammed = 0;
  ghost = 0;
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
    readonly line: number,
    distance: number,
  ) {
    const spec = vehicleSpec(kind);
    this.vehicle = new Vehicle(spec, pick(random, spec.colors));
    this.vehicle.build(false);
    this.vehicle.cruising = true;
    this.target = pointAt(route, distance, this.position);
    const next = route[this.target];
    if (!next) throw new Error('route needs points');
    this.direction.subVectors(next, this.position).normalize();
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

  /** Starts pulling into the first free curb spot a little ahead on this street, if there is one before the corner. */
  tryParking(fleet: Fleet, others: readonly MovingCar[]): boolean {
    const next = this.route[this.target];
    const { spec } = this.vehicle;
    if (!next || this.knocked || this.vehicle.damage >= SMOKE_AT || spec.kind === 'bus') return false;
    const remaining = this.position.distanceTo(next);
    const heading = Math.atan2(this.direction.x, this.direction.z);
    for (const ahead of PARK_AHEAD) {
      if (remaining < ahead + spec.length / 2 + 8) break;
      const x = this.position.x + this.direction.x * ahead - this.direction.z * PULL_OVER;
      const z = this.position.z + this.direction.z * ahead + this.direction.x * PULL_OVER;
      if (others.some((other) => other.pulling?.claims(x, z, (spec.length + other.length) / 2 + 2.4)) || !fleet.spotFree(x, z, heading, spec.length, spec.width)) continue;
      this.pulling = new PullOver(this.position.clone(), this.direction.clone(), ahead);
      return true;
    }
    return false;
  }

  update(dt: number, mustStop: boolean) {
    const { vehicle } = this;
    if (!this.knocked && (vehicle.jolt > KNOCK_DV || vehicle.wrecked || vehicle.burning)) this.knock();
    vehicle.jolt = 0;
    if (this.knocked) {
      this.drift(dt);
      return;
    }
    const pulling = this.pulling;
    const cruise = vehicle.damage >= SMOKE_AT ? LIMP_SPEED : CRUISE_SPEED;
    const desired = mustStop ? 0 : pulling ? Math.min(cruise, Math.sqrt(2 * 2.5 * Math.max(0, pulling.left - 0.05))) : cruise;
    this.speed += Math.sign(desired - this.speed) * Math.min(Math.abs(desired - this.speed), (mustStop ? 22 : 6) * dt);
    if (pulling) {
      this.pullOver(pulling, dt);
      return;
    }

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
    this.pose(this.position.x + this.offset.x, this.position.z + this.offset.y, this.heading);
  }

  private pullOver(pulling: PullOver, dt: number) {
    pulling.travelled = Math.min(pulling.length, pulling.travelled + this.speed * dt);
    const turn = pulling.pose(this.position);
    this.heading = Math.atan2(this.direction.x, this.direction.z) + turn;
    this.pose(this.position.x, this.position.z, this.heading);
    if (pulling.left < 0.06 || (pulling.left < 0.6 && this.speed < 0.05)) this.parked = true;
  }

  private pose(x: number, z: number, heading: number) {
    const { vehicle } = this;
    vehicle.setPose(x, z, heading);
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

function loopLength(route: readonly THREE.Vector3[]): number {
  return route.reduce((sum, point, k) => sum + point.distanceTo(route[(k + 1) % route.length] ?? point), 0);
}

/** Puts out at the point a distance round a loop and gives the index of the corner after it. */
function pointAt(route: readonly THREE.Vector3[], distance: number, out: THREE.Vector3): number {
  const total = loopLength(route);
  let left = ((distance % total) + total) % total;
  for (let k = 0; k < route.length; k++) {
    const a = route[k];
    const b = route[(k + 1) % route.length];
    if (!a || !b) continue;
    const length = a.distanceTo(b);
    if (left <= length) {
      out.lerpVectors(a, b, length > 0 ? left / length : 0);
      return (k + 1) % route.length;
    }
    left -= length;
  }
  out.copy(route[0] ?? out);
  return 1 % route.length;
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

/** Each loop and how many cars drive it each way. */
const ROUTES: [[number, number][], number][] = [
  [EDGE_LOOP, 5],
  [rectangle(1, CORE_BLOCKS - 1, 1, 3), 3],
  [rectangle(2, 3, 2, 3), 1],
  [rectangle(FIRST_BLOCK, LAST_BLOCK + 1, FIRST_BLOCK, LAST_BLOCK + 1), 7],
];

/** How many cars are out in traffic at once, both ways round every loop. */
export const TRAFFIC_CARS = ROUTES.reduce((sum, [, count]) => sum + count * 2, 0);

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

/**
 * Cars driving loops of the street grid. Now and then one pulls into a free curb spot and is handed to the fleet as a
 * parked car; one that parks, is stolen or is towed is made up later by a fresh car somewhere out of the player's sight.
 */
export class Traffic {
  readonly group = new THREE.Group();
  readonly vehicles: Vehicle[] = [];
  private readonly cars: MovingCar[] = [];
  private readonly lines: { route: THREE.Vector3[]; count: number }[] = [];
  private readonly random = createRandom(77);
  private refill = REFILL_SECONDS;

  constructor(private readonly fleet: Fleet) {
    for (const [roads, count] of ROUTES) {
      for (const clockwise of [true, false]) {
        const route = loop(roads, clockwise);
        const line = this.lines.push({ route, count }) - 1;
        const total = loopLength(route);
        for (let n = 0; n < count; n++) this.add(new MovingCar(pick(this.random, KINDS), this.random, route, line, ((n + (clockwise ? 0 : 0.5)) / count) * total));
      }
    }
  }

  get colliders(): THREE.Box3[] {
    return this.cars.flatMap((car) => car.vehicle.colliders);
  }

  /** obstacles are ground points (x, z) that cars must not drive into; viewer is where the player is. */
  update(dt: number, obstacles: readonly THREE.Vector2[], viewer: THREE.Vector3) {
    for (const car of this.cars) {
      car.ghost = Math.max(0, car.ghost - dt);
      const traffic = car.ghost <= 0 && this.cars.some((other) => other !== car && car.ahead(other.position.x, other.position.z, other.length / 2 + 3));
      const blocked = traffic || obstacles.some((point) => car.ahead(point.x, point.y, STOP_DISTANCE));
      car.jammed = traffic ? car.jammed + dt : 0;
      if (car.jammed > JAM_LIMIT) {
        car.ghost = JAM_GHOST;
        car.jammed = 0;
      }
      if (!car.pulling && !blocked && !car.knocked && this.random() < PARK_CHANCE * dt && this.fleet.canPark(viewer.x, viewer.z)) car.tryParking(this.fleet, this.cars);
      car.update(dt, blocked);
    }
    for (const car of [...this.cars]) {
      const { vehicle } = car;
      const done = (vehicle.wrecked && vehicle.wreckTime > WRECK_CLEAR) || car.stranded > GIVE_UP;
      if (done && Math.hypot(vehicle.x - viewer.x, vehicle.z - viewer.z) > CLEAR_DISTANCE) this.remove(car, true);
      else if (car.parked) {
        this.remove(car, false);
        this.fleet.park(vehicle);
      }
    }
    this.refill -= dt;
    if (this.refill <= 0) {
      this.refill = REFILL_SECONDS;
      this.fillGap(obstacles, viewer);
    }
  }

  /** Hides cars beyond the fog, which would only draw as fog. */
  cull(x: number, z: number) {
    for (const { vehicle } of this.cars) {
      if (vehicle.object) vehicle.object.visible = Math.hypot(vehicle.x - x, vehicle.z - z) < DRAW_DISTANCE;
    }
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

  /** Hands a traffic vehicle over to whoever stole it, with a model whose wheels turn; a fresh car joins its loop later. */
  hijack(vehicle: Vehicle): boolean {
    const car = this.cars.find((candidate) => candidate.vehicle === vehicle);
    if (!car) return false;
    vehicle.articulate();
    this.remove(car, false);
    vehicle.cruising = false;
    vehicle.stop();
    return true;
  }

  /** Cars knocked off their loop for good, or burnt out, which a tow truck can take away. */
  towable(): TowTarget[] {
    return this.cars.filter((car) => car.knocked && (car.vehicle.wrecked || car.stranded > SETTLE)).map((car) => ({ vehicle: car.vehicle, release: () => this.remove(car, true) }));
  }

  private add(car: MovingCar) {
    this.cars.push(car);
    this.vehicles.push(car.vehicle);
    if (car.vehicle.object) this.group.add(car.vehicle.object);
  }

  private remove(car: MovingCar, dispose: boolean) {
    const index = this.cars.indexOf(car);
    if (index < 0) return;
    this.cars.splice(index, 1);
    this.vehicles.splice(index, 1);
    if (dispose) car.vehicle.dispose();
    else car.vehicle.object?.removeFromParent();
  }

  /** Puts one missing car back on a loop that is short, somewhere the player cannot see it appear and clear of everything else. */
  private fillGap(obstacles: readonly THREE.Vector2[], viewer: THREE.Vector3) {
    const point = new THREE.Vector3();
    for (const [line, { route, count }] of this.lines.entries()) {
      if (this.cars.filter((car) => car.line === line).length >= count) continue;
      const total = loopLength(route);
      for (let attempt = 0; attempt < 6; attempt++) {
        const distance = this.random() * total;
        pointAt(route, distance, point);
        if (Math.hypot(point.x - viewer.x, point.z - viewer.z) < CLEAR_DISTANCE) continue;
        if (this.cars.some((car) => car.position.distanceTo(point) < SPAWN_CLEARANCE)) continue;
        if (obstacles.some((obstacle) => Math.hypot(obstacle.x - point.x, obstacle.y - point.z) < SPAWN_CLEARANCE / 2)) continue;
        this.add(new MovingCar(pick(this.random, KINDS), this.random, route, line, distance));
        return;
      }
    }
  }
}
