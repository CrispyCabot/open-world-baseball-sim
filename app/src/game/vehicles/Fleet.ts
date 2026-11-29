import { type CarLook, DEFAULT_CAR_LOOK } from '@owbs/shared';
import * as THREE from 'three';
import type { Area } from '../Area.js';
import { BLOCK_INDICES, CORE_BLOCKS, PARK_BLOCK, PARKING_OFFSET, ROAD_INDICES, blockCenter, inBallparkLot, roadCenter } from '../layout.js';
import type { GarageBay } from '../garages/GarageBay.js';
import { MAX_GARAGE_CARS } from '../garages/layout.js';
import { createRandom, pick, type Random } from '../random.js';
import { FleetMesh } from './FleetMesh.js';
import { VEHICLE_KINDS, rearReach, vehicleSpec } from './kinds.js';
import type { Rect } from './Rect.js';
import { distanceToRect, rectsOverlap } from './rectMath.js';
import { Vehicle } from './Vehicle.js';
import type { VehicleKind, VehicleSpec } from './VehicleSpec.js';

const SEGMENT = 16.5;
const GAP = 2.4;
const SHOWCASE_GAP = 3.2;
const DENSITY = 0.45;
export const ENTER_REACH = 1.6;
/** Where cleared vehicles go: far outside the world, so nothing ever reaches them. */
const RETIRED = 100_000;
/** Traffic that has pulled over and parked, at most; past it the oldest one far from the player makes room. */
export const MAX_PARKED_TRAFFIC = 16;
const RECYCLE_DISTANCE = 220;
/** Clear road kept in front of and behind a car pulling into a curb spot. */
const SPOT_GAP = 1.2;
/** Past the fog nothing shows, so live vehicles further away are not drawn. */
const DRAW_DISTANCE = 300;
const GARAGE_KINDS: readonly VehicleKind[] = ['sedan', 'sedan', 'suv', 'pickup'];
/** Chance each of a garage's tries at a bay parks a car there. */
const GARAGE_FILL = 0.8;
/** Standing on another level than a car, someone cannot get into it however close it is across the floor. */
const LEVEL_REACH = 2;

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

function curbArea(curb: Curb): Area {
  const across = roadCenter(curb.road) + curb.side * PARKING_OFFSET;
  const center = blockCenter(curb.block);
  const [x0, x1, z0, z1] = curb.alongX ? [center - SEGMENT, center + SEGMENT, across - 1.5, across + 1.5] : [across - 1.5, across + 1.5, center - SEGMENT, center + SEGMENT];
  return { x0, x1, z0, z1 };
}

function inArea(area: Area, x: number, z: number): boolean {
  return x > area.x0 && x < area.x1 && z > area.z0 && z < area.z1;
}

/** Whether a vehicle of this length facing along a road at this point sits wholly inside one of the city's curb strips. */
function onCurb(x: number, z: number, heading: number, length: number): boolean {
  const alongX = Math.abs(Math.sin(heading)) > 0.7;
  const [along, across] = alongX ? [x, z] : [z, x];
  const kerb = ROAD_INDICES.some((road) => Math.abs(Math.abs(across - roadCenter(road)) - PARKING_OFFSET) < 0.6);
  return kerb && BLOCK_INDICES.some((block) => Math.abs(along - blockCenter(block)) <= SEGMENT - length / 2);
}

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

/**
 * Every vehicle that sits at the curb, plus the ones the player has driven, bought or left somewhere, and traffic that
 * pulled over and parked. Only the city's own vehicles and the player's cars have ids and are saved.
 */
export class Fleet {
  readonly group = new THREE.Group();
  readonly live: Vehicle[] = [];
  /** Police cars and stolen cars, which a car pulling into a curb spot must not land on. */
  blockers: () => readonly Vehicle[] = () => [];
  /** Told whenever a vehicle leaves the world, so nothing keeps hold of it. */
  onGone: (vehicle: Vehicle) => void = () => {};
  private readonly parked: Vehicle[] = [];
  /** Every vehicle in the order the seeded layout made it, then the player's cars, so its index is a stable id across loads. */
  private readonly ordered: Vehicle[] = [];
  /** What is in the world now, for collisions, getting in and the maps. */
  private readonly present: Vehicle[] = [];
  /** Traffic that pulled over and parked; nobody's, and not saved. */
  private readonly extras: Vehicle[] = [];
  /** Cars parked in the garages, drawn from their own seed; nobody's, not saved and back in their bays on every load. */
  private readonly staged = new Set<Vehicle>();
  private readonly cleared: Area[] = [];
  private readonly kept = [...SHOWCASE.map(([curb]) => curb), ...KEEP_CLEAR].map(curbArea);
  private readonly seededCount: number;
  private readonly mesh: FleetMesh;
  private readonly random: Random;
  private readonly spot: Rect = { x: 0, z: 0, hx: 0, hz: 0, heading: 0 };

  constructor(seed: number, garages: readonly (readonly GarageBay[])[] = []) {
    this.random = createRandom(seed);
    for (const [curb, kinds] of SHOWCASE) this.fillCurb(curb, kinds);
    const curbs = everyCurb();
    for (const curb of curbs.filter(inCore)) this.fillCurb(curb, null);
    this.place(vehicleSpec('superCar'), SUPER_CAR_SPOT.x, SUPER_CAR_SPOT.z, SUPER_CAR_SPOT.heading);
    for (const curb of curbs.filter((curb) => !inCore(curb))) this.fillCurb(curb, null);
    this.seededCount = this.ordered.length;
    this.fillGarages(garages, createRandom(seed + 7919));
    this.mesh = new FleetMesh(this.parked);
    this.group.add(this.mesh.group);
  }

  /** How many vehicles the city itself made; ids below this are the same in every game. */
  get seeded(): number {
    return this.seededCount;
  }

  get all(): readonly Vehicle[] {
    return this.present;
  }

  colliders(x: number, z: number, reach: number): THREE.Box3[] {
    return this.present.filter((vehicle) => Math.hypot(vehicle.x - x, vehicle.z - z) < reach + 18).flatMap((vehicle) => vehicle.colliders);
  }

  /** The closest drivable vehicle whose cab is within reach of the player; wrecks and burning ones don't count. */
  nearest(x: number, z: number, y: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestDistance = ENTER_REACH;
    for (const vehicle of this.present) {
      if (Math.abs(vehicle.x - x) > 10 || Math.abs(vehicle.z - z) > 10 || Math.abs(vehicle.y - y) > LEVEL_REACH || vehicle.wrecked || vehicle.burning) continue;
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

  /** The first vehicle of a kind the city made, whether it is out on the street or not. */
  ofKind(kind: VehicleKind): Vehicle | null {
    return this.ordered.find((vehicle) => vehicle.spec.kind === kind) ?? null;
  }

  /** The live vehicles that have ids, which a save writes the poses of. */
  saved(): Vehicle[] {
    return this.live.filter((vehicle) => !this.extras.includes(vehicle) && !this.staged.has(vehicle));
  }

  isExtra(vehicle: Vehicle): boolean {
    return this.extras.includes(vehicle);
  }

  /** Swaps a parked vehicle for a live model with wheels that turn, and keeps it live from then on. */
  wake(vehicle: Vehicle) {
    if (this.extras.includes(vehicle)) {
      vehicle.articulate();
      return;
    }
    const index = this.parked.indexOf(vehicle);
    if (index < 0) return;
    this.parked.splice(index, 1);
    this.mesh.remove(vehicle);
    vehicle.baked = false;
    this.group.add(vehicle.build(true));
    this.live.push(vehicle);
  }

  /** Takes one vehicle out of the world, parked or live; one with an id keeps it, and summon brings it back. */
  retire(vehicle: Vehicle) {
    const parked = this.parked.indexOf(vehicle);
    if (parked >= 0) {
      this.parked.splice(parked, 1);
      this.mesh.remove(vehicle);
    }
    for (const list of [this.live, this.present, this.extras]) {
      const index = list.indexOf(vehicle);
      if (index >= 0) list.splice(index, 1);
    }
    this.staged.delete(vehicle);
    vehicle.dispose();
    vehicle.setPose(RETIRED, RETIRED, 0);
    this.onGone(vehicle);
  }

  /** Puts a vehicle at a spot as a live model, whether it was parked, live or retired. */
  summon(vehicle: Vehicle, x: number, z: number, heading: number) {
    this.wake(vehicle);
    if (!this.live.includes(vehicle)) {
      vehicle.baked = false;
      this.live.push(vehicle);
      this.group.add(vehicle.build(true));
    }
    if (!this.present.includes(vehicle)) this.present.push(vehicle);
    vehicle.setPose(x, z, heading);
  }

  /** Adds a vehicle the player has bought, live and drivable, after every seeded one so their ids stay the same. */
  adopt(spec: VehicleSpec, paint: string, x: number, z: number, heading: number, look: CarLook = DEFAULT_CAR_LOOK): Vehicle {
    const vehicle = new Vehicle(spec, paint);
    vehicle.look = look;
    vehicle.setPose(x, z, heading);
    this.ordered.push(vehicle);
    this.live.push(vehicle);
    this.present.push(vehicle);
    this.group.add(vehicle.build(true));
    return vehicle;
  }

  /** Gives a vehicle that is not the city's, such as a stolen one or parked traffic, an id of its own: it is the player's now. */
  keep(vehicle: Vehicle) {
    const extra = this.extras.indexOf(vehicle);
    if (extra >= 0) this.extras.splice(extra, 1);
    this.staged.delete(vehicle);
    if (this.ordered.includes(vehicle)) return;
    this.ordered.push(vehicle);
    if (!this.live.includes(vehicle)) this.live.push(vehicle);
    if (!this.present.includes(vehicle)) this.present.push(vehicle);
    if (!vehicle.object) vehicle.build(true);
    if (vehicle.object) this.group.add(vehicle.object);
    vehicle.articulate();
  }

  /** Whether traffic may pull over now, making room by taking away the oldest parked traffic far from the player. */
  canPark(viewerX: number, viewerZ: number): boolean {
    if (this.extras.length < MAX_PARKED_TRAFFIC) return true;
    const old = this.extras.find((vehicle) => Math.hypot(vehicle.x - viewerX, vehicle.z - viewerZ) > RECYCLE_DISTANCE);
    if (old) this.retire(old);
    return !!old;
  }

  /** True when a car of this size can pull into the curb here without touching anything or landing somewhere kept clear. */
  spotFree(x: number, z: number, heading: number, length: number, width: number): boolean {
    if (!onCurb(x, z, heading, length) || inBallparkLot(x, z) || this.cleared.some((area) => inArea(area, x, z)) || this.kept.some((area) => inArea(area, x, z))) return false;
    const spot = this.spot;
    Object.assign(spot, { x, z, heading, hx: width / 2 + 0.3, hz: length / 2 + SPOT_GAP });
    const reach = length / 2 + SPOT_GAP + 14;
    const touches = (vehicle: Vehicle) => Math.abs(vehicle.x - x) < reach && Math.abs(vehicle.z - z) < reach && vehicle.rects.some((rect) => rectsOverlap(spot, rect));
    return !this.present.some(touches) && !this.blockers().some(touches);
  }

  /** Takes a traffic car that has stopped at the curb and leaves it there as a parked car anyone can get into. */
  park(vehicle: Vehicle) {
    vehicle.cruising = false;
    vehicle.stop();
    this.extras.push(vehicle);
    this.live.push(vehicle);
    this.present.push(vehicle);
    if (vehicle.object) this.group.add(vehicle.object);
  }

  /** Hides live vehicles beyond the fog, which would only draw as fog. */
  cull(x: number, z: number) {
    for (const vehicle of this.live) {
      if (vehicle.object) vehicle.object.visible = Math.hypot(vehicle.x - x, vehicle.z - z) < DRAW_DISTANCE;
    }
  }

  /** Takes every parked vehicle inside the area off the street for good, and any traffic parked there; ones the player has moved stay. */
  clearArea(area: Area) {
    this.cleared.push(area);
    for (const vehicle of [...this.parked]) {
      if (!inArea(area, vehicle.x, vehicle.z)) continue;
      this.parked.splice(this.parked.indexOf(vehicle), 1);
      this.present.splice(this.present.indexOf(vehicle), 1);
      this.mesh.remove(vehicle);
      vehicle.setPose(RETIRED, RETIRED, 0);
    }
    for (const vehicle of this.extras.filter((extra) => inArea(area, extra.x, extra.z))) this.retire(vehicle);
  }

  /** Parks a few cars nose in across each garage's bays, never more than MAX_GARAGE_CARS in one garage. */
  private fillGarages(garages: readonly (readonly GarageBay[])[], random: Random) {
    for (const bays of garages) {
      const taken = new Set<number>();
      for (let n = 0; n < MAX_GARAGE_CARS; n++) {
        const index = Math.floor(random() * bays.length);
        const bay = bays[index];
        const spec = vehicleSpec(pick(random, GARAGE_KINDS));
        const paint = pick(random, spec.colors);
        if (!bay || taken.has(index) || random() > GARAGE_FILL) continue;
        taken.add(index);
        const vehicle = new Vehicle(spec, paint);
        vehicle.setPose(bay.x, bay.z, bay.heading, bay.y);
        vehicle.baked = true;
        this.parked.push(vehicle);
        this.present.push(vehicle);
        this.staged.add(vehicle);
      }
    }
  }

  private place(spec: VehicleSpec, x: number, z: number, heading: number) {
    const vehicle = new Vehicle(spec, pick(this.random, spec.colors));
    vehicle.setPose(x, z, heading);
    vehicle.baked = true;
    this.parked.push(vehicle);
    this.ordered.push(vehicle);
    this.present.push(vehicle);
  }
  private fillCurb(curb: Curb, kinds: VehicleKind[] | null) {
    const across = roadCenter(curb.road) + curb.side * PARKING_OFFSET;
    const heading = curb.alongX ? curb.side * (Math.PI / 2) : curb.side > 0 ? Math.PI : 0;
    const forward = curb.alongX ? Math.sin(heading) : Math.cos(heading);
    const center = blockCenter(curb.block);
    if (curb.alongX ? inBallparkLot(center, across) : inBallparkLot(across, center)) return;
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
      const along = center + offset;
      this.place(spec, curb.alongX ? along : across, curb.alongX ? across : along, heading);
      cursor += span + gap;
    }
  }
}
