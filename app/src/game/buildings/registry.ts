import { SHOP_KINDS, type Plot } from '@owbs/shared';
import type { Area } from '../Area.js';
import type { CityBuilding } from '../CityBuilding.js';
import type { CityDesign } from '../CityDesign.js';
import { BALLPARK_LOT, PARK_BLOCK, blockCenter, isCoreBlock } from '../layout.js';
import { PLOT_SPECS, TIER_EXPANSIONS } from '../plots/plots.js';
import { createRandom, type Random } from '../random.js';
import type { BuildingRecord } from './BuildingRecord.js';
import type { BuildingRole } from './BuildingRole.js';
import { frameOf } from './frame.js';
import { hashString } from './hash.js';
import { LANDMARKS } from './landmarks.js';
import { INTERIOR_FLOOR } from './planning.js';

/** Chance a usable building becomes a store building, by how far its block is from the park. */
const NEAR_CHANCE = 0.18;
const CORE_CHANCE = 0.1;
const OUTER_CHANCE = 0.05;
const SHOWROOM_SIZE = 14;
const GARAGE_WIDTH = 11;
const GARAGE_DEPTH = 13;
/** A seeded city picks each one-off building from this many of the nearest that fit. */
const SPREAD = 4;
/** A seeded city keeps at least this many store floors off the plots, so the planner can give every kind of shop one. */
const FREE_FRONTS = SHOP_KINDS.length * 2;
/** Landmarks that stay the city's solid boxes, with only a sign and a door on the street. */
const SOLID_ROLES: readonly BuildingRole[] = ['police', 'sketchy'];

function inBlock(record: BuildingRecord, block: { i: number; j: number }): boolean {
  return record.building.block.i === block.i && record.building.block.j === block.j;
}

const byArea = (a: BuildingRecord, b: BuildingRecord) => b.building.w * b.building.d - a.building.w * a.building.d;

function overlaps(building: CityBuilding, area: Area): boolean {
  return building.x + building.w / 2 > area.x0 && building.x - building.w / 2 < area.x1 && building.z + building.d / 2 > area.z0 && building.z - building.d / 2 < area.z1;
}

/** Plot blocks, the ballpark lot and everything the stadium can grow over, read from the plots module when built. */
export function blockedAreas(): Area[] {
  return [BALLPARK_LOT, ...Object.values(PLOT_SPECS).map((plot) => plot.area), ...Object.values(TIER_EXPANSIONS).flatMap((grown) => grown.areas)];
}

function plotUnder(building: CityBuilding): Plot | null {
  return Object.values(PLOT_SPECS).find((plot) => overlaps(building, plot.area))?.id ?? null;
}

export function maxFloors(building: CityBuilding): number {
  return Math.max(1, Math.floor((building.height - 0.3) / INTERIOR_FLOOR));
}

/**
 * Every city building with a stable id and a role: the dealership, mechanic, Misters Pizza and LANDMARKS off the plots
 * (a seeded city picks each from the few nearest that fit), then store buildings by chance, on plots too when seeded.
 */
export class BuildingRegistry {
  readonly all: BuildingRecord[];
  readonly enterable: BuildingRecord[];
  private readonly byIds = new Map<string, BuildingRecord>();

  constructor(
    buildings: readonly CityBuilding[],
    readonly design: CityDesign,
  ) {
    const blocked = blockedAreas();
    const seeded = design.seed !== null;
    this.all = buildings.map((building): BuildingRecord => {
      const free = !blocked.some((area) => overlaps(building, area));
      const plot = free ? null : plotUnder(building);
      return { id: building.id, building, role: 'plain', floors: 0, usable: free || (seeded && plot !== null), plot, seed: hashString(`${design.buildingSalt}:${building.id}`) };
    });
    for (const record of this.all) this.byIds.set(record.id, record);
    const usable = this.all.filter((record) => record.usable);
    const free = usable.filter((record) => record.plot === null);
    const core = free.filter((record) => isCoreBlock(record.building.block.i, record.building.block.j));
    const draw: Random | null = seeded ? createRandom(hashString(`${design.buildingSalt}:landmarks`)) : null;
    const choose = (sorted: BuildingRecord[]) => (draw ? sorted[Math.floor(draw() * Math.min(SPREAD, sorted.length))] : sorted[0]);

    const showrooms = core.filter((record) => {
      const frame = frameOf(record.building);
      return frame.width >= SHOWROOM_SIZE && frame.depth >= SHOWROOM_SIZE;
    });
    const dealership = core.filter((record) => inBlock(record, design.dealershipBlock)).sort(byArea)[0] ?? [...(showrooms.length ? showrooms : core)].sort(byArea)[0];
    if (dealership) {
      dealership.role = 'carStore';
      dealership.floors = 1;
    }

    const sx = blockCenter(PARK_BLOCK.i);
    const sz = blockCenter(PARK_BLOCK.j);
    const distance = (record: BuildingRecord) => Math.hypot(record.building.door.x - sx, record.building.door.z - sz);
    const pizza = choose(core.filter((record) => record.role === 'plain').sort((a, b) => distance(a) - distance(b)));
    if (pizza) pizza.role = 'pizza';
    const garage = core
      .filter((record) => {
        const frame = frameOf(record.building);
        return record.role === 'plain' && frame.width >= GARAGE_WIDTH && frame.depth >= GARAGE_DEPTH;
      })
      .sort((a, b) => distance(a) - distance(b))[0];
    const roomiest = core.filter((record) => record.role === 'plain').sort(byArea)[0];
    const big = core.filter((record) => record.role === 'plain' && inBlock(record, design.mechanicBlock)).sort(byArea)[0];
    const mechanic = big ?? garage ?? roomiest;
    if (mechanic) mechanic.role = 'mechanic';
    for (const landmark of LANDMARKS) {
      const fits = (record: BuildingRecord) => {
        const frame = frameOf(record.building);
        return record.role === 'plain' && frame.width >= landmark.width && frame.depth >= landmark.depth;
      };
      const plainNear = (list: BuildingRecord[]) => choose(list.filter(fits).sort((a, b) => distance(a) - distance(b)));
      const chosen = plainNear(core) ?? plainNear(free) ?? free.filter((record) => record.role === 'plain').sort((a, b) => frameOf(b.building).depth - frameOf(a.building).depth)[0];
      if (chosen) chosen.role = landmark.role;
    }

    for (const record of usable) {
      const random = createRandom(record.seed);
      const { i, j } = record.building.block;
      const ring = Math.max(Math.abs(i - PARK_BLOCK.i), Math.abs(j - PARK_BLOCK.j));
      const chance = !isCoreBlock(i, j) ? OUTER_CHANCE : ring <= 1 ? NEAR_CHANCE : CORE_CHANCE;
      if (record.role === 'plain' && random() < chance) record.role = 'store';
      if (record.role !== 'plain' && record.role !== 'carStore' && !SOLID_ROLES.includes(record.role)) record.floors = 1 + Math.floor(random() * maxFloors(record.building));
    }
    if (draw) this.keepFreeFronts(core, draw);
    this.enterable = this.all.filter((record) => record.floors > 0);
  }

  /** Turns plain core buildings into stores until enough store floors stand off the plots. */
  private keepFreeFronts(core: BuildingRecord[], draw: Random) {
    const fronts = () => this.all.filter((record) => record.usable && record.plot === null && record.role === 'store').reduce((sum, record) => sum + record.floors, 0);
    const plain = core.filter((record) => record.role === 'plain');
    while (fronts() < FREE_FRONTS && plain.length > 0) {
      const record = plain.splice(Math.floor(draw() * plain.length), 1)[0];
      if (!record) break;
      record.role = 'store';
      record.floors = 1 + Math.floor(draw() * maxFloors(record.building));
    }
  }

  byId(id: string): BuildingRecord | undefined {
    return this.byIds.get(id);
  }
}
