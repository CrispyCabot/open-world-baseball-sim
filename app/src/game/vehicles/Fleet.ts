import { type CarLook, DEFAULT_CAR_LOOK } from '@owbs/shared';
import * as THREE from 'three';
import type { Area } from '../Area.js';
import { BLOCK_INDICES, CORE_BLOCKS, PARK_BLOCK, PARKING_OFFSET, ROAD_INDICES, blockCenter, inBallparkLot, roadCenter } from '../layout.js';
import { createRandom, pick, type Random } from '../random.js';
import { FleetMesh } from './FleetMesh.js';
import { VEHICLE_KINDS, rearReach, vehicleSpec } from './kinds.js';
import { distanceToRect } from './rectMath.js';
import { Vehicle } from './Vehicle.js';
import type { VehicleKind, VehicleSpec } from './VehicleSpec.js';

const SEGMENT = 16.5;
const GAP = 2.4;
const SHOWCASE_GAP = 3.2;
const DENSITY = 0.45;
const ENTER_REACH = 1.6;
/** Where cleared vehicles go: far outside the world, so nothing ever reaches them. */
const RETIRED = 100_000;

interface Curb {
  road: number;
  block: number;
  side: number;
  alongX: boolean;
}

const SHOWCASE: [Curb, VehicleKind[]][] = [
  [{ road: 3, block: 2, side: -1, alongX: true }, ['sedan', 'suv', 'pickup', 'boxTruck']],
  [{ road: 3, block: 3, side: 1, alongX: true }, ['semi', 'bus']],
  [{ road: 3, block: 3, side: -1, alongX: true }, ['semiTrailer']],
];

/**
 * Across the road from the spawn, east of the ballpark entrance, facing along an empty curb.
 * Made after every core vehicle and before the outer rings' so older saves keep their vehicle ids.
 */
const SUPER_CAR_SPOT = { x: blockCenter(PARK_BLOCK.i) - 4.5, z: roadCenter(3) + PARKING_OFFSET, heading: Math.PI / 2 };

/** Left empty in front of the ballpark entrance, apart from the super car further east. */
const KEEP_CLEAR: Curb[] = [{ road: 3, block: 2, side: 1, alongX: true }];

function sameCurb(a: Curb, b: Curb): boolean {
  return a.road === b.road && a.block === b.block && a.side === b.side && a.alongX === b.alongX;
}

function inCore(curb: Curb): boolean {
  return curb.road >= 0 && curb.road <= CORE_BLOCKS && curb.block >= 0 && curb.block < CORE_BLOCKS;
}

function everyCurb(): Curb[] {
  const curbs: Curb[] = [];
  for (const road of ROAD_INDICES) {
    for (const block of BLOCK_INDICES) {
      for (const side of [-1, 1]) {
        for (const alongX of [true, false]) {
          const curb = { road, block, side, alongX };
          if (SHOWCASE.some(([taken]) => sameCurb(taken, curb)) || KEEP_CLEAR.some((clear) => sameCurb(clear, curb))) continue;
          curbs.push(curb);
        }
      }
    }
  }
  return curbs;
}

function weightedKind(random: Random): VehicleKind {
  const specs = [...VEHICLE_KINDS.values()].filter((spec) => spec.parkingWeight > 0);
  const total = specs.reduce((sum, spec) => sum + spec.parkingWeight, 0);
  let roll = random() * total;
  for (const spec of specs) {
    roll -= spec.parkingWeight;
    if (roll <= 0) return spec.kind;
  }
  return 'sedan';
}

/** Every vehicle that sits at the curb, plus the ones the player has driven and left somewhere. */
export class Fleet {
  readonly group = new THREE.Group();
  readonly live: Vehicle[] = [];
  private readonly parked: Vehicle[] = [];
  /** Every vehicle in the order the seeded layout made it, so its index is a stable id across loads. */
  private readonly ordered: Vehicle[] = [];
  private readonly mesh: FleetMesh;
  private readonly random: Random;

  constructor(seed: number) {
    this.random = createRandom(seed);
    for (const [curb, kinds] of SHOWCASE) this.fillCurb(curb, kinds);
    const curbs = everyCurb();
    for (const curb of curbs.filter(inCore)) this.fillCurb(curb, null);
    this.place(vehicleSpec('superCar'), SUPER_CAR_SPOT.x, SUPER_CAR_SPOT.z, SUPER_CAR_SPOT.heading);
    for (const curb of curbs.filter((curb) => !inCore(curb))) this.fillCurb(curb, null);
    this.mesh = new FleetMesh(this.parked);
    this.group.add(this.mesh.group);
  }

  get all(): readonly Vehicle[] {
    return this.ordered;
  }

  colliders(x: number, z: number, reach: number): THREE.Box3[] {
    return this.all.filter((vehicle) => Math.hypot(vehicle.x - x, vehicle.z - z) < reach + 18).flatMap((vehicle) => vehicle.colliders);
  }

  /** The closest drivable vehicle whose cab is within reach of the player; wrecks and burning ones don't count. */
  nearest(x: number, z: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestDistance = ENTER_REACH;
    for (const vehicle of this.all) {
      if (Math.abs(vehicle.x - x) > 10 || Math.abs(vehicle.z - z) > 10 || vehicle.wrecked || vehicle.burning) continue;
      const distance = distanceToRect(vehicle.cabRect, x, z);
      if (distance < bestDistance) {
        best = vehicle;
        bestDistance = distance;
      }
    }
    return best;
  }

  byId(id: number): Vehicle | undefined {
    return this.ordered[id];
  }

  idOf(vehicle: Vehicle): number {
    return this.ordered.indexOf(vehicle);
  }

  /** Swaps a parked vehicle for a live model with wheels that turn, and keeps it live from then on. */
  wake(vehicle: Vehicle) {
    const index = this.parked.indexOf(vehicle);
    if (index < 0) return;
    this.parked.splice(index, 1);
    this.mesh.remove(vehicle);
    vehicle.baked = false;
    this.group.add(vehicle.build(true));
    this.live.push(vehicle);
  }

  /** Takes one vehicle out of the world, parked or live, keeping its id; summon brings it back. */
  retire(vehicle: Vehicle) {
    const parked = this.parked.indexOf(vehicle);
    if (parked >= 0) {
      this.parked.splice(parked, 1);
      this.mesh.remove(vehicle);
    }
    const live = this.live.indexOf(vehicle);
    if (live >= 0) this.live.splice(live, 1);
    vehicle.dispose();
    vehicle.setPose(RETIRED, RETIRED, 0);
  }

  /** Puts a vehicle at a spot as a live model, whether it was parked, live or retired. */
  summon(vehicle: Vehicle, x: number, z: number, heading: number) {
    this.wake(vehicle);
    if (!this.live.includes(vehicle)) {
      vehicle.baked = false;
      this.live.push(vehicle);
      this.group.add(vehicle.build(true));
    }
    vehicle.setPose(x, z, heading);
  }

  /** Adds a vehicle the player has bought, live and drivable, after every seeded one so their ids stay the same. */
  adopt(spec: VehicleSpec, paint: string, x: number, z: number, heading: number, look: CarLook = DEFAULT_CAR_LOOK): Vehicle {
    const vehicle = new Vehicle(spec, paint);
    vehicle.look = look;
    vehicle.setPose(x, z, heading);
    this.ordered.push(vehicle);
    this.live.push(vehicle);
    this.group.add(vehicle.build(true));
    return vehicle;
  }

  /** Takes every parked vehicle inside the area off the street for good; ones the player has moved stay. */
  clearArea(area: Area) {
    for (const vehicle of [...this.parked]) {
      if (vehicle.x <= area.x0 || vehicle.x >= area.x1 || vehicle.z <= area.z0 || vehicle.z >= area.z1) continue;
      this.parked.splice(this.parked.indexOf(vehicle), 1);
      this.mesh.remove(vehicle);
      vehicle.setPose(RETIRED, RETIRED, 0);
    }
  }

  private place(spec: VehicleSpec, x: number, z: number, heading: number) {
    const vehicle = new Vehicle(spec, pick(this.random, spec.colors));
    vehicle.setPose(x, z, heading);
    vehicle.baked = true;
    this.parked.push(vehicle);
    this.ordered.push(vehicle);
  }

  private fillCurb(curb: Curb, kinds: VehicleKind[] | null) {
    const across = roadCenter(curb.road) + curb.side * PARKING_OFFSET;
    const heading = curb.alongX ? curb.side * (Math.PI / 2) : curb.side > 0 ? Math.PI : 0;
    const forward = curb.alongX ? Math.sin(heading) : Math.cos(heading);
    const centre = blockCenter(curb.block);
    if (curb.alongX ? inBallparkLot(centre, across) : inBallparkLot(across, centre)) return;
    let cursor = -SEGMENT;
    const queue = kinds ? [...kinds] : null;
    const gap = queue ? SHOWCASE_GAP : GAP;
    while (cursor < SEGMENT) {
      const kind = queue ? queue.shift() : weightedKind(this.random);
      if (!kind) break;
      const spec = vehicleSpec(kind);
      const front = spec.length / 2;
      const back = rearReach(spec);
      const span = front + back;
      if (cursor + span > SEGMENT) {
        if (queue) break;
        cursor += 2;
        continue;
      }
      if (!queue && this.random() > DENSITY) {
        cursor += span + gap;
        continue;
      }
      const offset = forward > 0 ? cursor + back : cursor + front;
      const along = centre + offset;
      this.place(spec, curb.alongX ? along : across, curb.alongX ? across : along, heading);
      cursor += span + gap;
    }
  }
}
