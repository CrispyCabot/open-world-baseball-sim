import * as THREE from 'three';
import { CORE_BLOCKS, FIRST_BLOCK, LAST_BLOCK, LANE_OFFSET, roadCenter } from './layout.js';
import { createRandom, pick } from './random.js';
import type { TowTarget } from './streets/TowTarget.js';
import { Lane } from './traffic/Lane.js';
import { MovingCar } from './traffic/MovingCar.js';
import { TRAFFIC } from './traffic/tuning.js';
import type { Fleet } from './vehicles/Fleet.js';
import type { Rect } from './vehicles/Rect.js';
import { distanceToRect, rectsOverlap } from './vehicles/rectMath.js';
import type { Vehicle } from './vehicles/Vehicle.js';
import { VehicleGrid } from './vehicles/VehicleGrid.js';
import type { VehicleKind } from './vehicles/VehicleSpec.js';

const KINDS: VehicleKind[] = ['sedan', 'sedan', 'suv', 'suv', 'pickup', 'boxTruck', 'bus'];
const FUTURE_STEPS = Math.round(TRAFFIC.yieldHorizon / TRAFFIC.yieldStep);
const PATH_STEPS = Math.round(TRAFFIC.lookAhead / TRAFFIC.lookStep);
/** A car easing into a curb spot was promised room by the spot check, so it looks with a smaller gap. */
const PULL_GAP = 0.6;
const PULL_SIDE = 0.1;
/** Within about 11 degrees of each other's heading and a metre of each other's line, two vehicles share a lane. */
const ALIGNED = 0.98;
const IN_LANE = 1.2;

function blankRect(): Rect {
  return { x: 0, z: 0, hx: 0, hz: 0, heading: 0 };
}

function touching(a: Rect, b: Rect): boolean {
  const reach = Math.hypot(a.hx, a.hz) + Math.hypot(b.hx, b.hz);
  return Math.abs(a.x - b.x) <= reach && Math.abs(a.z - b.z) <= reach && rectsOverlap(a, b);
}

function hits(vehicle: Vehicle, rect: Rect): boolean {
  return vehicle.rects.some((part) => touching(part, rect));
}

function meets(rect: Rect, theirs: readonly Rect[]): boolean {
  return theirs.some((other) => touching(rect, other));
}

/** The first step at which mine and theirs meet, theirs holding stride rects a step, or -1. */
function clash(mine: readonly Rect[], theirs: readonly Rect[], stride: number): number {
  for (let j = 0; j < mine.length; j++) {
    const rect = mine[j];
    if (!rect) continue;
    for (let n = j * stride; n < (j + 1) * stride; n++) {
      const other = theirs[n];
      if (other && touching(rect, other)) return j;
    }
  }
  return -1;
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
 * Cars driving loops of the street grid. Each looks along its own path for anything in the way and keeps a gap, and gives
 * way where its path meets another car's; one that touches another vehicle anyway is handed to the crash physics. Now and
 * then one pulls into a free curb spot and is handed to the fleet as a parked car; one that parks, is stolen or is towed
 * is made up later by a fresh car somewhere out of the player's sight.
 */
export class Traffic {
  readonly group = new THREE.Group();
  readonly vehicles: Vehicle[] = [];
  private readonly cars: MovingCar[] = [];
  private readonly byVehicle = new Map<Vehicle, MovingCar>();
  private readonly lines: { lane: Lane; count: number }[] = [];
  private readonly random = createRandom(77);
  private readonly grid = new VehicleGrid(16);
  private readonly nearby: Vehicle[] = [];
  private readonly candidates: Vehicle[] = [];
  private readonly body = blankRect();
  private readonly behind = blankRect();
  private readonly probe = blankRect();
  private readonly velocity = new THREE.Vector2();
  /** Where vehicles outside traffic are headed over the next few seconds, worked out once a frame when first asked for. */
  private readonly predicted = new Map<Vehicle, Rect[]>();
  private readonly spare: Rect[][] = [];
  private refill = TRAFFIC.refillSeconds;

  constructor(private readonly fleet: Fleet) {
    for (const [roads, count] of ROUTES) {
      for (const clockwise of [true, false]) {
        const lane = new Lane(loop(roads, clockwise));
        const line = this.lines.push({ lane, count }) - 1;
        for (let n = 0; n < count; n++) {
          const s = this.clearStart(lane, ((n + (clockwise ? 0 : 0.5)) / count) * lane.total);
          this.add(new MovingCar(pick(this.random, KINDS), this.random, lane, line, s));
        }
      }
    }
  }

  get colliders(): THREE.Box3[] {
    return this.cars.flatMap((car) => car.vehicle.colliders);
  }

  /**
   * others are the vehicles outside traffic that can be in the road, walker is the player on foot, driven is the vehicle
   * the player drives (stopped for, never given way to by guessing its path) and viewer is where the player is.
   */
  update(dt: number, others: readonly Vehicle[], walker: THREE.Vector2 | null, driven: Vehicle | null, viewer: THREE.Vector3) {
    const { cars, grid } = this;
    for (const car of cars) car.check();
    grid.clear();
    for (const car of cars) grid.add(car.vehicle);
    for (const vehicle of others) grid.add(vehicle);
    this.forget();
    const driving = cars.filter((car) => !car.knocked);
    for (const car of driving) this.sweep(car, walker);
    for (const car of driving) this.untangle(car, dt);
    for (const car of driving) this.foresee(car);
    for (const car of driving) this.giveWay(car, driven);
    for (const car of cars) {
      if (car.knocked) this.recover(car, dt);
      else {
        car.bold = Math.max(0, car.bold - dt);
        car.giving = car.yielding && !car.queued && car.speed < 0.3 ? car.giving + dt : 0;
        if (car.giving > TRAFFIC.jamLimit) {
          car.bold = TRAFFIC.boldFor;
          car.giving = 0;
        }
        if (!car.pulling && !car.held && car.allowed > 1 && this.random() < TRAFFIC.parkChance * dt && this.fleet.canPark(viewer.x, viewer.z)) car.tryParking(this.fleet, cars);
        if (car.pulling && car.stalled > TRAFFIC.pullGiveUp) this.abandon(car);
      }
      car.drive(dt);
    }
    for (const car of [...cars]) {
      const { vehicle } = car;
      const done = (vehicle.wrecked && vehicle.wreckTime > TRAFFIC.wreckClear) || car.stranded > TRAFFIC.giveUp;
      if (done && Math.hypot(vehicle.x - viewer.x, vehicle.z - viewer.z) > TRAFFIC.clearDistance) this.remove(car, true);
      else if (car.parked) {
        this.remove(car, false);
        this.fleet.park(vehicle);
      }
    }
    this.refill -= dt;
    if (this.refill <= 0) {
      this.refill = TRAFFIC.refillSeconds;
      this.fillGap(viewer);
    }
  }

  /** Hides cars beyond the fog, which would only draw as fog. */
  cull(x: number, z: number) {
    for (const { vehicle } of this.cars) {
      if (vehicle.object) vehicle.object.visible = Math.hypot(vehicle.x - x, vehicle.z - z) < TRAFFIC.drawDistance;
    }
  }

  /** The traffic vehicle whose cab the player is close enough to climb into: stopped or crawling, and still running. */
  nearest(x: number, z: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestDistance = TRAFFIC.hijackReach;
    for (const { vehicle } of this.cars) {
      if (vehicle.wrecked || vehicle.burning || Math.abs(vehicle.speed) > TRAFFIC.hijackSpeed || Math.abs(vehicle.x - x) > 10 || Math.abs(vehicle.z - z) > 10) continue;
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
    const car = this.byVehicle.get(vehicle);
    if (!car) return false;
    vehicle.articulate();
    this.remove(car, false);
    vehicle.cruising = false;
    vehicle.stop();
    return true;
  }

  /** Cars knocked off their loop for good, or burnt out, which a tow truck can take away. */
  towable(): TowTarget[] {
    return this.cars.filter((car) => car.knocked && (car.vehicle.wrecked || car.stranded > TRAFFIC.settle)).map((car) => ({ vehicle: car.vehicle, release: () => this.remove(car, true) }));
  }

  /** How far the car may drive along its path before it would come within its gap of anything, and how fast that is going its way. */
  private sweep(car: MovingCar, walker: THREE.Vector2 | null) {
    const { vehicle } = car;
    const gap = car.pulling ? PULL_GAP : TRAFFIC.stopGap;
    const side = car.pulling ? PULL_SIDE : TRAFFIC.sideMargin;
    const body = car.footprint(0, this.body, side, 0);
    let free = TRAFFIC.lookAhead;
    let lead = 0;
    car.blocker = null;
    const candidates = this.candidates;
    candidates.length = 0;
    const fx = Math.sin(body.heading);
    const fz = Math.cos(body.heading);
    for (const other of this.grid.near(vehicle.x, vehicle.z, TRAFFIC.lookAhead + gap + TRAFFIC.headway * car.speed, this.nearby)) {
      if (other === vehicle) continue;
      if (!hits(other, body)) candidates.push(other);
      else if (other.rects.some((part) => touching(part, body) && (part.x - body.x) * fx + (part.z - body.z) * fz > 0)) {
        free = 0;
        lead = this.along(other, body.heading);
        car.blocker = other;
      }
    }
    const margin = gap + TRAFFIC.headway * car.speed;
    const reach = car.pulling ? Math.min(TRAFFIC.lookAhead, car.pulling.left) + margin : TRAFFIC.lookAhead + margin;
    for (let k = 1; !car.blocker && k * TRAFFIC.lookStep <= reach + TRAFFIC.lookStep && candidates.length > 0; k++) {
      const probe = car.footprint(k * TRAFFIC.lookStep, this.probe, side, 0);
      const blocker = candidates.find((other) => hits(other, probe));
      if (!blocker) continue;
      free = Math.max(0, (k - 1) * TRAFFIC.lookStep - margin);
      lead = this.along(blocker, probe.heading);
      car.blocker = blocker;
    }
    const stepping = walker !== null && car.ahead(walker.x, walker.y, TRAFFIC.walkerStop);
    car.allowed = stepping ? 0 : Math.min(car.cruise, Math.sqrt(lead * lead + 2 * TRAFFIC.comfortBrake * free));
    car.hard = stepping || (free <= 0 && lead < car.speed);
    car.held = stepping || (free < 0.5 && lead < 0.5);
    car.queued = car.blocker !== null && lead < 0.5;
  }

  /**
   * Cars that each stand in the next one's path, round to the first, would wait for ever, so after a moment the newest
   * of them with nothing behind it backs up a little along its lane, then holds back while the others get through.
   */
  private untangle(car: MovingCar, dt: number) {
    const ring = this.ring(car);
    car.tangled = ring ? car.tangled + dt : 0;
    car.deferring = Math.max(0, car.deferring - dt);
    const free = (other: MovingCar) => !other.pulling && this.roomBehind(other);
    if (ring && car.tangled >= TRAFFIC.tangledFor && free(car) && !ring.some((other) => other.id > car.id && free(other))) {
      car.deferring = TRAFFIC.deferFor;
      car.allowed = -TRAFFIC.reverseSpeed;
    } else if (car.deferring > 0) car.allowed = Math.min(car.allowed, 0);
    else return;
    car.hard = false;
    car.held = true;
  }

  private roomBehind(car: MovingCar): boolean {
    const back = car.footprint(-TRAFFIC.reverseRoom, this.probe, TRAFFIC.sideMargin, 0);
    const { vehicle } = car;
    for (const other of this.grid.near(back.x, back.z, car.length, this.nearby)) {
      if (other !== vehicle && other !== car.blocker && hits(other, back)) return false;
    }
    return true;
  }

  /** The other cars in a ring of cars each blocked by the next and back to this one, or null. */
  private ring(car: MovingCar): MovingCar[] | null {
    const ring: MovingCar[] = [];
    let next = car.blocker ? this.byVehicle.get(car.blocker) : undefined;
    while (next && !next.knocked && ring.length < 6) {
      if (next === car) return ring;
      ring.push(next);
      next = next.blocker ? this.byVehicle.get(next.blocker) : undefined;
    }
    return null;
  }

  /** Speed of a vehicle along a heading, never below 0. */
  private along(vehicle: Vehicle, heading: number): number {
    const { x, y } = vehicle.velocityAt(0, 0, this.velocity);
    return Math.max(0, x * Math.sin(heading) + y * Math.cos(heading));
  }

  /** Where the car will be every yieldStep seconds if it drives on at its probe speed. */
  private foresee(car: MovingCar) {
    const { future } = car;
    car.pathKnown = 0;
    const pace = car.held ? 0 : Math.max(car.speed, TRAFFIC.probeSpeed);
    for (let j = 0; j <= FUTURE_STEPS; j++) car.footprint(pace * j * TRAFFIC.yieldStep, (future[j] ??= blankRect()), 0, 0, TRAFFIC.yieldMargin);
  }

  /** Slows the car to stop short of where another vehicle's path crosses its own, when the other has the right of way. */
  private giveWay(car: MovingCar, driven: Vehicle | null) {
    car.yielding = false;
    if (car.held || car.bold > 0) return;
    const { vehicle } = car;
    let room = Infinity;
    for (const other of this.grid.near(vehicle.x, vehicle.z, TRAFFIC.yieldRange, this.nearby)) {
      if (other === vehicle || other === driven || this.following(car, other)) continue;
      const them = this.byVehicle.get(other);
      const cruising = them !== undefined && !them.knocked;
      if (other === car.blocker) {
        if (cruising) room = Math.min(room, this.roomBefore(car, them.future));
        continue;
      }
      if (cruising && (them.held || them.blocker === vehicle)) continue;
      if (!cruising && Math.hypot(other.speed, other.slip) < 1) continue;
      const theirs = cruising ? them.future : this.predict(other);
      const step = clash(car.future, theirs, cruising ? 1 : other.rects.length);
      if (step < 0 || (cruising && !this.yields(car, them, step))) continue;
      room = Math.min(room, this.roomBefore(car, theirs));
    }
    if (room === Infinity) return;
    car.yielding = true;
    car.allowed = Math.min(car.allowed, Math.sqrt(2 * TRAFFIC.comfortBrake * room));
  }

  /** Whether a gives way to b where their paths first meet, at step; of any two cars exactly one gives way. */
  private yields(a: MovingCar, b: MovingCar, step: number): boolean {
    if (a.bold > 0 !== b.bold > 0) return b.bold > 0;
    const [aNow] = a.future;
    const [bNow] = b.future;
    const aIn = aNow !== undefined && meets(aNow, b.future);
    const bIn = bNow !== undefined && meets(bNow, a.future);
    if (aIn !== bIn) return bIn;
    if (a.queued !== b.queued) return a.queued;
    const aThen = a.future[step];
    const bThen = b.future[step];
    if (!aThen || !bThen) return a.id > b.id;
    const x = (aThen.x + bThen.x) / 2;
    const z = (aThen.z + bThen.z) / 2;
    const aTime = Math.hypot(a.vehicle.x - x, a.vehicle.z - z) / Math.max(a.speed, TRAFFIC.probeSpeed);
    const bTime = Math.hypot(b.vehicle.x - x, b.vehicle.z - z) / Math.max(b.speed, TRAFFIC.probeSpeed);
    if (Math.abs(aTime - bTime) > TRAFFIC.yieldTie) return aTime > bTime;
    return a.id > b.id;
  }

  /** Metres the car can drive along its path before its body meets any of theirs. */
  private roomBefore(car: MovingCar, theirs: readonly Rect[]): number {
    const { path } = car;
    for (let k = 0; k <= PATH_STEPS; k++) {
      const rect = (path[k] ??= blankRect());
      if (k >= car.pathKnown) {
        car.footprint(k * TRAFFIC.lookStep, rect, 0, 0, TRAFFIC.yieldMargin);
        car.pathKnown = k + 1;
      }
      if (meets(rect, theirs)) return Math.max(0, (k - 1) * TRAFFIC.lookStep);
    }
    return TRAFFIC.lookAhead;
  }

  /** Another vehicle squarely in the same lane is for whichever of the two is behind to keep clear of. */
  private following(car: MovingCar, other: Vehicle): boolean {
    const { vehicle } = car;
    const fx = Math.sin(vehicle.heading);
    const fz = Math.cos(vehicle.heading);
    const dx = other.x - vehicle.x;
    const dz = other.z - vehicle.z;
    const along = dx * fx + dz * fz;
    const across = Math.abs(dx * fz - dz * fx);
    const same = fx * Math.sin(other.heading) + fz * Math.cos(other.heading);
    return same > ALIGNED && across < IN_LANE && (along > 0 || along < -car.length / 2);
  }

  /** A vehicle outside traffic carried on at its present velocity, every part of it every yieldStep seconds, grown by yieldMargin. */
  private predict(vehicle: Vehicle): Rect[] {
    const known = this.predicted.get(vehicle);
    if (known) return known;
    const rects = this.spare.pop() ?? [];
    rects.length = 0;
    const { x, y } = vehicle.velocityAt(0, 0, this.velocity);
    for (let j = 0; j <= FUTURE_STEPS; j++) {
      const t = j * TRAFFIC.yieldStep;
      for (const part of vehicle.rects) rects.push({ x: part.x + x * t, z: part.z + y * t, hx: part.hx + TRAFFIC.yieldMargin, hz: part.hz + TRAFFIC.yieldMargin, heading: part.heading });
    }
    this.predicted.set(vehicle, rects);
    return rects;
  }

  private forget() {
    for (const rects of this.predicted.values()) this.spare.push(rects);
    this.predicted.clear();
  }

  /** A knocked car that has come to rest pulls back into its lane when it is close, facing the right way and the lane is clear. */
  private recover(car: MovingCar, dt: number) {
    if (!car.settled(dt)) return;
    const s = car.rejoinSpot();
    if (s >= 0 && this.laneClear(car, s)) car.rejoin(s);
    else car.stranded += dt;
  }

  /** Held up halfway into a spot, the car pulls back out into its lane once it can. */
  private abandon(car: MovingCar) {
    const s = car.rejoinSpot();
    if (s >= 0 && this.laneClear(car, s)) car.rejoin(s);
  }

  /** Nothing stands where the car would be at s round its lane, and nothing is driving up behind that spot. */
  private laneClear(car: MovingCar, s: number): boolean {
    const { vehicle } = car;
    const spot = car.onLane(s, this.probe, 0, 0, TRAFFIC.yieldMargin, false);
    const behind = car.onLane(s - (car.length + TRAFFIC.rejoinBehind) / 2, this.behind, 0, 0, TRAFFIC.yieldMargin, false);
    behind.hz = TRAFFIC.rejoinBehind / 2;
    for (const other of this.grid.near(spot.x, spot.z, TRAFFIC.rejoinBehind + car.length, this.nearby)) {
      if (other === vehicle) continue;
      if (hits(other, spot)) return false;
      if (Math.hypot(other.speed, other.slip) > 1 && hits(other, behind)) return false;
    }
    return true;
  }

  /** Moves a starting car on round its lane until it is clear of every car already placed. */
  private clearStart(lane: Lane, s: number): number {
    const point = new THREE.Vector3();
    for (let attempt = 0; attempt < 12; attempt++) {
      lane.at(s + attempt * 4, point);
      if (this.cars.every(({ vehicle }) => Math.hypot(vehicle.x - point.x, vehicle.z - point.z) >= TRAFFIC.spawnClearance)) return s + attempt * 4;
    }
    return s;
  }

  private add(car: MovingCar) {
    this.cars.push(car);
    this.vehicles.push(car.vehicle);
    this.byVehicle.set(car.vehicle, car);
    if (car.vehicle.object) this.group.add(car.vehicle.object);
  }

  private remove(car: MovingCar, dispose: boolean) {
    const index = this.cars.indexOf(car);
    if (index < 0) return;
    this.cars.splice(index, 1);
    this.vehicles.splice(index, 1);
    this.byVehicle.delete(car.vehicle);
    if (dispose) car.vehicle.dispose();
    else car.vehicle.object?.removeFromParent();
  }

  /** Puts one missing car back on a loop that is short, somewhere the player cannot see it appear and clear of everything else. */
  private fillGap(viewer: THREE.Vector3) {
    const point = new THREE.Vector3();
    for (const [line, { lane, count }] of this.lines.entries()) {
      if (this.cars.filter((car) => car.line === line).length >= count) continue;
      for (let attempt = 0; attempt < 6; attempt++) {
        const s = this.random() * lane.total;
        lane.at(s, point);
        if (Math.hypot(point.x - viewer.x, point.z - viewer.z) < TRAFFIC.clearDistance) continue;
        if (this.cars.some(({ vehicle }) => Math.hypot(vehicle.x - point.x, vehicle.z - point.z) < TRAFFIC.spawnClearance)) continue;
        const near = this.grid.near(point.x, point.z, TRAFFIC.spawnClearance / 2, this.nearby);
        if (near.some((vehicle) => vehicle.rects.some((rect) => distanceToRect(rect, point.x, point.z) < TRAFFIC.spawnClearance / 2))) continue;
        this.add(new MovingCar(pick(this.random, KINDS), this.random, lane, line, s));
        return;
      }
    }
  }
}
