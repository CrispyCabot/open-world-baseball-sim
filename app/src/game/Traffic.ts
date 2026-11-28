import * as THREE from 'three';
import { BLOCKS, LANE_OFFSET, roadCenter } from './layout.js';
import { createRandom, pick, type Random } from './random.js';
import { vehicleSpec } from './vehicles/kinds.js';
import { Vehicle } from './vehicles/Vehicle.js';
import type { VehicleKind } from './vehicles/VehicleSpec.js';

const CRUISE_SPEED = 9;
const STOP_DISTANCE = 6;
const KINDS: VehicleKind[] = ['sedan', 'sedan', 'suv', 'suv', 'pickup', 'boxTruck', 'bus'];

class MovingCar {
  readonly vehicle: Vehicle;
  readonly position = new THREE.Vector3();
  readonly direction = new THREE.Vector3();
  speed = CRUISE_SPEED;
  private target = 0;
  private heading = 0;

  constructor(
    kind: VehicleKind,
    random: Random,
    private readonly route: THREE.Vector3[],
    start: number,
  ) {
    const spec = vehicleSpec(kind);
    this.vehicle = new Vehicle(spec, pick(random, spec.colors));
    this.vehicle.build(false);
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
    const desired = mustStop ? 0 : CRUISE_SPEED;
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
    this.vehicle.setPose(this.position.x, this.position.z, this.heading);
  }
}

/** A rectangular loop of road centre lines, offset into the right-hand lane for its direction. */
function loop(west: number, east: number, north: number, south: number, clockwise: boolean): THREE.Vector3[] {
  const [a, b, c, d] = [roadCenter(west), roadCenter(east), roadCenter(north), roadCenter(south)];
  const corners = [
    new THREE.Vector3(a, 0, c),
    new THREE.Vector3(b, 0, c),
    new THREE.Vector3(b, 0, d),
    new THREE.Vector3(a, 0, d),
  ];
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
  private readonly cars: MovingCar[] = [];

  constructor() {
    const random = createRandom(77);
    const routes: [number, number, number, number, number][] = [
      [0, BLOCKS, 0, BLOCKS, 3],
      [1, BLOCKS - 1, 1, 3, 2],
      [2, 3, 2, 3, 1],
    ];
    for (const [west, east, north, south, count] of routes) {
      for (const clockwise of [true, false]) {
        const route = loop(west, east, north, south, clockwise);
        for (let n = 0; n < count; n++) {
          const car = new MovingCar(pick(random, KINDS), random, route, n + (clockwise ? 0 : 2));
          this.cars.push(car);
          if (car.vehicle.object) this.group.add(car.vehicle.object);
        }
      }
    }
  }

  get vehicles(): Vehicle[] {
    return this.cars.map((car) => car.vehicle);
  }

  get colliders(): THREE.Box3[] {
    return this.cars.flatMap((car) => car.vehicle.colliders);
  }

  /** obstacles are ground points (x, z) that cars must not drive into. */
  update(dt: number, obstacles: readonly THREE.Vector2[]) {
    for (const car of this.cars) {
      const blocked =
        obstacles.some((point) => car.ahead(point.x, point.y, STOP_DISTANCE)) ||
        this.cars.some((other) => other !== car && car.ahead(other.position.x, other.position.z, other.length / 2 + 3));
      car.update(dt, blocked);
    }
  }
}
