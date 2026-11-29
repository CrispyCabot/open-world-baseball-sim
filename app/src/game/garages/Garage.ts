import * as THREE from 'three';
import type { Area } from '../Area.js';
import type { BuildingFrame } from '../buildings/BuildingFrame.js';
import { localBox, toLocal, toWorld } from '../buildings/frame.js';
import { CURB_HEIGHT, blockCenter } from '../layout.js';
import type { GarageBay } from './GarageBay.js';
import type { GarageOutline } from './GarageOutline.js';
import type { GaragePart } from './GaragePart.js';
import type { GarageSite } from './GarageSite.js';
import type { GarageStep } from './GarageStep.js';
import { AISLES, BAY_DEPTH, BAY_WIDTH, CORE, GARAGE_SIZE, HALF, ISLAND_BAY, KICKER, LEVEL, PARAPET, PILLAR, RAMP, RAMP_LANE, ROOF_GAP, SLAB, WALL } from './layout.js';
import type { Slope } from './Slope.js';

const HEADINGS = { north: 0, south: Math.PI, west: Math.PI / 2, east: -Math.PI / 2 } as const;
/** Height differences count this much more than flat ones when finding where someone is along the way up. */
const CLIMB_WEIGHT = 3;
const NODE_REACH = 3;
const ENTRANCE_REACH = 4;
const OFF_PATH = 2.5;
/** Ramps reach this far past their ends, so the seam with the deck never drops a wheel through. */
const EDGE = 0.05;

/** One parking garage: its frame, colliders, ramps, bays and the way up through it, all in world space. */
export class Garage {
  readonly frame: BuildingFrame;
  readonly roof: number;
  readonly parts: GaragePart[] = [];
  readonly colliders: THREE.Box3[] = [];
  readonly slopes: Slope[] = [];
  readonly bays: GarageBay[] = [];
  /** The way from the street up every ramp to the roof, for the police. */
  readonly path: THREE.Vector3[] = [];
  /** The ground deck's dead-end loop, from beside the first ramp's foot out to its far corner. */
  private readonly ground: THREE.Vector3[] = [];
  readonly footprint: Area;
  readonly outline: GarageOutline;

  constructor(readonly site: GarageSite) {
    const heading = HEADINGS[site.side];
    const cx = blockCenter(site.i);
    const cz = blockCenter(site.j);
    this.roof = this.level(site.decks);
    this.frame = {
      x: cx - Math.sin(heading) * HALF,
      z: cz - Math.cos(heading) * HALF,
      heading,
      width: GARAGE_SIZE,
      depth: GARAGE_SIZE,
      base: CURB_HEIGHT,
      height: this.roof + PARAPET - CURB_HEIGHT,
    };
    this.footprint = this.area(-HALF, HALF, 0, GARAGE_SIZE);
    this.buildColliders();
    this.buildSlopes();
    this.buildBays();
    this.buildPath();
    const lines = this.bays.filter((bay) => Math.abs(bay.y - CURB_HEIGHT) < 0.01).map((bay) => this.bayArea(bay));
    this.outline = { footprint: this.footprint, ramp: this.area(RAMP.s0, RAMP.s1, RAMP.v0, RAMP.v1), lines };
  }

  /** The foot of the driveway in from the street. */
  get entrance(): THREE.Vector3 {
    return this.path[0] ?? toWorld(this.frame, RAMP_LANE, -3);
  }

  get decks(): number {
    return this.site.decks;
  }

  /** World height of a level's floor: 0 is the ground floor, decks is the roof. */
  level(k: number): number {
    return CURB_HEIGHT + LEVEL * k;
  }

  /** A local rectangle as a world area. */
  area(s0: number, s1: number, v0: number, v1: number): Area {
    const box = localBox(this.frame, s0, s1, 0, 0, v0, v1);
    return { x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z };
  }

  contains(x: number, z: number, margin = 0): boolean {
    const { x0, x1, z0, z1 } = this.footprint;
    return x > x0 - margin && x < x1 + margin && z > z0 - margin && z < z1 + margin;
  }

  /** The highest ramp surface under a point that is no higher than limit, or -Infinity off every ramp. */
  surface(x: number, z: number, limit: number): number {
    let best = -Infinity;
    for (const slope of this.slopes) {
      const dx = x - slope.x;
      const dz = z - slope.z;
      const along = dx * slope.ax + dz * slope.az;
      if (Math.abs(along) > slope.halfLength + EDGE || Math.abs(dx * slope.az - dz * slope.ax) > slope.halfWidth) continue;
      const t = THREE.MathUtils.clamp((along + slope.halfLength) / (2 * slope.halfLength), 0, 1);
      const height = slope.bottom + (slope.top - slope.bottom) * t;
      if (height <= limit && height > best) best = height;
    }
    return best;
  }

  /**
   * The next point along the way up (or down) for someone at x, y, z heading for the point at progress goal; outside
   * the garage that is the entrance from the street.
   */
  step(x: number, y: number, z: number, goal: number): GarageStep {
    const entrance = this.path[0] ?? new THREE.Vector3();
    if (!this.contains(x, z) && Math.hypot(entrance.x - x, entrance.z - z) > ENTRANCE_REACH) return { x: entrance.x, z: entrance.z, inside: false };
    const ground = this.onGround(x, y, z);
    const out = ground ? this.groundStep(x, z) : null;
    if (out) return out;
    const at = this.contains(x, z) ? this.progress(x, y, z) : 0;
    const last = this.path.length - 1;
    const on = this.along(this.path, at);
    if (!ground && this.contains(x, z) && !this.onRamp(x, z) && Math.hypot(on.x - x, on.z - z) > OFF_PATH) return on;
    const near = (index: number) => {
      const node = this.path[index];
      return !!node && Math.hypot(node.x - x, node.z - z) < NODE_REACH && Math.abs(node.y - y) < 1;
    };
    let index = goal > at ? Math.min(last, Math.floor(at) + 1) : Math.max(0, Math.ceil(at) - 1);
    if (goal > at) while (index < last && near(index)) index++;
    else while (index > 0 && near(index)) index--;
    const node = this.path[index] ?? entrance;
    return { x: node.x, z: node.z, inside: true };
  }

  /** Whether a point is in the ramp lane, walled off from the decks along its length. */
  onRamp(x: number, z: number): boolean {
    const { s, v } = this.local(x, z);
    return s > RAMP.s0 - WALL && s < RAMP.s1 && v > RAMP.v0 && v < RAMP.v1;
  }

  /**
   * How far along the way up a point is: the index of the path node before it plus the fraction to the next, measured
   * along the ramps for a point on one and along the flat stretches for a point on a deck, which walls part from them.
   */
  progress(x: number, y: number, z: number): number {
    if (this.onGround(x, y, z)) return 1;
    let best = 0;
    let bestDistance = Infinity;
    const ramp = this.onRamp(x, z);
    for (let index = 0; index < this.path.length - 1; index++) {
      const a = this.path[index];
      const b = this.path[index + 1];
      if (!a || !b || Math.abs(b.y - a.y) > 0.1 !== ramp) continue;
      const ex = b.x - a.x;
      const ey = (b.y - a.y) * CLIMB_WEIGHT;
      const ez = b.z - a.z;
      const length = ex * ex + ey * ey + ez * ez || 1;
      const t = THREE.MathUtils.clamp(((x - a.x) * ex + (y - a.y) * CLIMB_WEIGHT * ey + (z - a.z) * ez) / length, 0, 1);
      const distance = Math.hypot(a.x + ex * t - x, (a.y - y) * CLIMB_WEIGHT + ey * t, a.z + ez * t - z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index + t;
      }
    }
    return best;
  }

  /** Out of a bay into the aisle: the point on a chain of nodes at a progress along it. */
  private along(chain: readonly THREE.Vector3[], progress: number): GarageStep {
    const index = Math.min(Math.floor(progress), chain.length - 2);
    const a = chain[index]!;
    const b = chain[index + 1] ?? a;
    const t = progress - index;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, inside: true };
  }

  private onGround(x: number, y: number, z: number): boolean {
    return y < this.level(1) - LEVEL / 2 && this.contains(x, z) && !this.onRamp(x, z);
  }

  /** Back along the ground loop toward the first ramp's foot, or null once near enough to it. */
  private groundStep(x: number, z: number): GarageStep | null {
    if (this.local(x, z).s > RAMP.s0 - WALL) return null;
    let best = 0;
    let bestDistance = Infinity;
    for (let index = 0; index < this.ground.length - 1; index++) {
      const a = this.ground[index]!;
      const b = this.ground[index + 1]!;
      const ex = b.x - a.x;
      const ez = b.z - a.z;
      const t = THREE.MathUtils.clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      const distance = Math.hypot(a.x + ex * t - x, a.z + ez * t - z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index + t;
      }
    }
    if (bestDistance > OFF_PATH) return this.along(this.ground, best);
    let index = Math.ceil(best) - 1;
    while (index >= 0 && Math.hypot(this.ground[index]!.x - x, this.ground[index]!.z - z) < NODE_REACH) index--;
    const node = index >= 0 ? this.ground[index] : null;
    return node ? { x: node.x, z: node.z, inside: true } : null;
  }

  local(x: number, z: number): { s: number; v: number } {
    return toLocal(this.frame, x, z);
  }

  private box(kind: GaragePart['kind'], s0: number, s1: number, y0: number, y1: number, v0: number, v1: number) {
    this.parts.push({ kind, s0, s1, y0, y1, v0, v1 });
    this.colliders.push(localBox(this.frame, s0, s1, y0, y1, v0, v1));
  }

  private buildColliders() {
    const base = CURB_HEIGHT;
    const top = this.roof + PARAPET;
    for (let k = 1; k <= this.decks; k++) {
      const y = this.level(k);
      this.box('slab', -HALF, RAMP.s0, y - SLAB, y, 0, GARAGE_SIZE);
      this.box('slab', RAMP.s0, HALF, y - SLAB, y, 0, RAMP.v0);
      this.box('slab', RAMP.s0, HALF, y - SLAB, y, RAMP.v1, GARAGE_SIZE);
    }
    for (let k = 0; k <= this.decks; k++) {
      const y = this.level(k);
      const roof = k === this.decks;
      const fronts: [number, number][] = k === 0 ? [[-HALF, RAMP.s0], [RAMP.s1, HALF]] : roof ? [[ROOF_GAP.front, HALF]] : [[-HALF, HALF]];
      for (const [s0, s1] of fronts) this.box('parapet', s0, s1, y, y + PARAPET, 0, WALL);
      this.box('parapet', -HALF, HALF, y, y + PARAPET, GARAGE_SIZE - WALL, GARAGE_SIZE);
      this.box('parapet', -HALF, -HALF + WALL, y, y + PARAPET, roof ? ROOF_GAP.left : WALL, GARAGE_SIZE - WALL);
      this.box('parapet', HALF - WALL, HALF, y, y + PARAPET, WALL, RAMP.v0);
      this.box('parapet', HALF - WALL, HALF, y, y + PARAPET, RAMP.v1, GARAGE_SIZE - WALL);
    }
    this.box('wall', RAMP.s0 - WALL, RAMP.s0, base, top, RAMP.v0, RAMP.v1);
    this.box('wall', RAMP.s1, HALF, base, top, RAMP.v0, RAMP.v1);
    this.box('wall', RAMP.s0, RAMP.s1, this.roof, top, RAMP.v0 - WALL, RAMP.v0);
    this.box('wall', RAMP.s0, RAMP.s1, base, this.level(1) - SLAB, RAMP.v1 - WALL, RAMP.v1);
    this.box('core', CORE.s0, CORE.s1, base, this.roof, CORE.v0, CORE.v1);
    for (const [s, v] of this.pillars()) this.box('pillar', s - PILLAR / 2, s + PILLAR / 2, base, this.roof, v - PILLAR / 2, v + PILLAR / 2);
    for (const [s, v] of this.roofLamps()) this.box('post', s - 0.15, s + 0.15, this.roof, this.roof + 5, v - 0.15, v + 0.15);
  }

  /** Where the pillars stand, in local s and v. */
  pillars(): [number, number][] {
    const edge = HALF - 0.15;
    const near = 0.15;
    const far = GARAGE_SIZE - 0.15;
    return [
      ...[near, 8.6, 17, 25.4, far].map((v): [number, number] => [-edge, v]),
      ...[near, RAMP.v0 - 0.15, RAMP.v1 + 0.15, far].map((v): [number, number] => [edge, v]),
      ...[-8.4, 0, RAMP.s0 - 0.25].flatMap((s): [number, number][] => [
        [s, near],
        [s, far],
      ]),
      ...[AISLES.left[0] - 0.15, AISLES.left[1] + 0.15].flatMap((s) => [RAMP.v0 + 0.15, 17, RAMP.v1 - 0.15].map((v): [number, number] => [s, v])),
    ];
  }

  /** The lamp posts round the roof, kept clear of the jump's corner. */
  roofLamps(): [number, number][] {
    const edge = HALF - 0.7;
    return [
      [-edge, GARAGE_SIZE - 0.7],
      [edge, GARAGE_SIZE - 0.7],
      [edge, 0.7],
      [0, 0.7],
      [-edge, 17],
    ];
  }

  /** The jump's run, in local s and v: from where it starts to its lip. */
  kicker(): { start: [number, number]; lip: [number, number]; across: [number, number] } {
    const d = Math.SQRT1_2;
    return {
      start: [KICKER.s + d * KICKER.length, KICKER.v + d * KICKER.length],
      lip: [KICKER.s, KICKER.v],
      across: [d, -d],
    };
  }

  private slope(s: number, v: number, ds: number, dv: number, halfLength: number, halfWidth: number, bottom: number, top: number) {
    const center = toWorld(this.frame, s, v);
    const cos = Math.cos(this.frame.heading);
    const sin = Math.sin(this.frame.heading);
    this.slopes.push({ x: center.x, z: center.z, ax: cos * ds + sin * dv, az: -sin * ds + cos * dv, halfLength, halfWidth, bottom, top });
  }

  private buildSlopes() {
    const half = (RAMP.v1 - RAMP.v0) / 2;
    for (let k = 0; k < this.decks; k++) this.slope(RAMP_LANE, RAMP.v0 + half, 0, 1, half, (RAMP.s1 - RAMP.s0) / 2, this.level(k), this.level(k + 1));
    const { start, lip } = this.kicker();
    const d = Math.SQRT1_2;
    this.slope((start[0] + lip[0]) / 2, (start[1] + lip[1]) / 2, -d, -d, KICKER.length / 2, KICKER.width / 2, this.roof, this.roof + KICKER.rise);
  }

  /** Bay centers and the way their noses face, in local s, v and a local direction. */
  baySpots(): { s: number; v: number; ds: number; dv: number }[] {
    const spots: { s: number; v: number; ds: number; dv: number }[] = [];
    for (let n = 0; n < 6; n++) {
      const v = RAMP.v0 + BAY_WIDTH * (n + 0.5);
      spots.push({ s: -HALF + WALL + BAY_DEPTH / 2, v, ds: -1, dv: 0 });
      spots.push({ s: AISLES.left[1] + BAY_DEPTH / 2, v, ds: 1, dv: 0 });
    }
    for (let n = 0; n < 3; n++) {
      const s = AISLES.left[1] + BAY_DEPTH + ISLAND_BAY * (n + 0.5);
      spots.push({ s, v: RAMP.v0 + BAY_DEPTH / 2, ds: 0, dv: 1 });
      spots.push({ s, v: RAMP.v1 - BAY_DEPTH / 2, ds: 0, dv: -1 });
    }
    return spots;
  }

  private buildBays() {
    const cos = Math.cos(this.frame.heading);
    const sin = Math.sin(this.frame.heading);
    for (let k = 0; k < this.decks; k++) {
      for (const { s, v, ds, dv } of this.baySpots()) {
        const at = toWorld(this.frame, s, v);
        this.bays.push({ x: at.x, z: at.z, y: this.level(k), heading: Math.atan2(cos * ds + sin * dv, -sin * ds + cos * dv) });
      }
    }
  }

  private bayArea(bay: GarageBay): Area {
    const { s, v } = this.local(bay.x, bay.z);
    const across = Math.abs(Math.cos(this.frame.heading - bay.heading)) > 0.5;
    const [hs, hv] = across ? [ISLAND_BAY / 2, BAY_DEPTH / 2] : [BAY_DEPTH / 2, BAY_WIDTH / 2];
    return this.area(s - hs, s + hs, v - hv, v + hv);
  }

  private node(s: number, v: number, k: number) {
    this.path.push(toWorld(this.frame, s, v, this.level(k)));
  }

  private buildPath() {
    const front = (AISLES.front[0] + AISLES.front[1]) / 2;
    const back = (AISLES.back[0] + AISLES.back[1]) / 2;
    const left = (AISLES.left[0] + AISLES.left[1]) / 2;
    this.node(RAMP_LANE, -3, 0);
    this.node(RAMP_LANE, front - 0.15, 0);
    for (const [s, v] of [[RAMP_LANE, front], [left, front], [left, back]] as const) this.ground.push(toWorld(this.frame, s, v, this.level(0)));
    for (let k = 0; k < this.decks; k++) {
      this.node(RAMP_LANE, RAMP.v0, k);
      this.node(RAMP_LANE, RAMP.v1, k + 1);
      this.node(RAMP_LANE, back, k + 1);
      if (k + 1 === this.decks) break;
      this.node(left, back, k + 1);
      this.node(left, front, k + 1);
      this.node(RAMP.s0, front, k + 1);
      this.node(RAMP_LANE, front, k + 1);
    }
    this.node(0, 25, this.decks);
    this.node(-8, 10, this.decks);
  }
}
