import type { Area } from '../Area.js';
import { assignCrimePlaces } from '../crime/crimePlaces.js';
import type { CityBuilding } from '../CityBuilding.js';
import { BALLPARK_LOT, DEALERSHIP_BLOCK, MECHANIC_BLOCK, PARK_BLOCK, blockCenter, isCoreBlock } from '../layout.js';
import { PLOT_SPECS, TIER_EXPANSIONS } from '../plots/plots.js';
import { createRandom } from '../random.js';
import type { BuildingRecord } from './BuildingRecord.js';
import { frameOf } from './frame.js';
import { hashString } from './hash.js';
import { INTERIOR_FLOOR } from './planning.js';

const SEED = 'owbs-buildings-1';
/** Chance a usable building becomes a store building, by how far its block is from the park. */
const NEAR_CHANCE = 0.18;
const CORE_CHANCE = 0.1;
const OUTER_CHANCE = 0.05;
const SHOWROOM_SIZE = 14;
const GARAGE_WIDTH = 11;
const GARAGE_DEPTH = 13;
/** Room for a bench press and a treadmill, or a batting cage lane, on one ground floor. */
const GYM_SIZE = { width: 9, depth: 14 };
const CAGES_SIZE = { width: 8, depth: 16 };

function inBlock(record: BuildingRecord, block: { i: number; j: number }): boolean {
  return record.building.block.i === block.i && record.building.block.j === block.j;
}

const byArea = (a: BuildingRecord, b: BuildingRecord) => b.building.w * b.building.d - a.building.w * a.building.d;

function overlaps(building: CityBuilding, area: Area): boolean {
  return building.x + building.w / 2 > area.x0 && building.x - building.w / 2 < area.x1 && building.z + building.d / 2 > area.z0 && building.z - building.d / 2 < area.z1;
}

/** Plot blocks, the ballpark lot and everything the stadium can grow over, read from the plots module when built. */
function blockedAreas(): Area[] {
  return [BALLPARK_LOT, ...Object.values(PLOT_SPECS).map((plot) => plot.area), ...Object.values(TIER_EXPANSIONS).flatMap((grown) => grown.areas)];
}

export function maxFloors(building: CityBuilding): number {
  return Math.max(1, Math.floor((building.height - 0.3) / INTERIOR_FLOOR));
}

/**
 * Every city building with a stable id and a role. A seeded few become store buildings; the whole-block building in
 * the dealership block becomes the car dealership, the usable building nearest the spawn becomes Misters Pizza and the
 * big lot in the mechanic block becomes the mechanic, its whole ground floor a garage; the nearest deep enough ones become the gym and the batting cages. The police station and the Sketchy Shop come last.
 */
export class BuildingRegistry {
  readonly all: BuildingRecord[];
  readonly enterable: BuildingRecord[];
  private readonly byIds = new Map<string, BuildingRecord>();

  constructor(buildings: readonly CityBuilding[]) {
    const blocked = blockedAreas();
    this.all = buildings.map((building) => ({
      id: building.id,
      building,
      role: 'plain',
      floors: 0,
      usable: !blocked.some((area) => overlaps(building, area)),
      seed: hashString(`${SEED}:${building.id}`),
    }));
    for (const record of this.all) this.byIds.set(record.id, record);
    const usable = this.all.filter((record) => record.usable);
    const core = usable.filter((record) => isCoreBlock(record.building.block.i, record.building.block.j));

    const showrooms = core.filter((record) => {
      const frame = frameOf(record.building);
      return frame.width >= SHOWROOM_SIZE && frame.depth >= SHOWROOM_SIZE;
    });
    const dealership = core.filter((record) => inBlock(record, DEALERSHIP_BLOCK)).sort(byArea)[0] ?? [...(showrooms.length ? showrooms : core)].sort(byArea)[0];
    if (dealership) {
      dealership.role = 'carStore';
      dealership.floors = 1;
    }

    const sx = blockCenter(PARK_BLOCK.i);
    const sz = blockCenter(PARK_BLOCK.j);
    const distance = (record: BuildingRecord) => Math.hypot(record.building.door.x - sx, record.building.door.z - sz);
    const pizza = core.filter((record) => record.role === 'plain').sort((a, b) => distance(a) - distance(b))[0];
    if (pizza) pizza.role = 'pizza';
    const garage = core
      .filter((record) => {
        const frame = frameOf(record.building);
        return record.role === 'plain' && frame.width >= GARAGE_WIDTH && frame.depth >= GARAGE_DEPTH;
      })
      .sort((a, b) => distance(a) - distance(b))[0];
    const roomiest = core.filter((record) => record.role === 'plain').sort(byArea)[0];
    const big = core.filter((record) => record.role === 'plain' && inBlock(record, MECHANIC_BLOCK)).sort(byArea)[0];
    const mechanic = big ?? garage ?? roomiest;
    if (mechanic) mechanic.role = 'mechanic';
    for (const [role, size] of [['gym', GYM_SIZE], ['cages', CAGES_SIZE]] as const) {
      const fits = (record: BuildingRecord) => {
        const frame = frameOf(record.building);
        return record.role === 'plain' && frame.width >= size.width && frame.depth >= size.depth;
      };
      const plainNear = (list: BuildingRecord[]) => list.filter(fits).sort((a, b) => distance(a) - distance(b))[0];
      const chosen = plainNear(core) ?? plainNear(usable) ?? usable.filter((record) => record.role === 'plain').sort((a, b) => frameOf(b.building).depth - frameOf(a.building).depth)[0];
      if (chosen) chosen.role = role;
    }

    for (const record of usable) {
      const random = createRandom(record.seed);
      const { i, j } = record.building.block;
      const ring = Math.max(Math.abs(i - PARK_BLOCK.i), Math.abs(j - PARK_BLOCK.j));
      const chance = !isCoreBlock(i, j) ? OUTER_CHANCE : ring <= 1 ? NEAR_CHANCE : CORE_CHANCE;
      if (record.role === 'plain' && random() < chance) record.role = 'store';
      if (record.role === 'store' || record.role === 'pizza' || record.role === 'mechanic' || record.role === 'gym' || record.role === 'cages') record.floors = 1 + Math.floor(random() * maxFloors(record.building));
    }
    assignCrimePlaces(usable);
    this.enterable = this.all.filter((record) => record.floors > 0);
  }

  byId(id: string): BuildingRecord | undefined {
    return this.byIds.get(id);
  }
}
