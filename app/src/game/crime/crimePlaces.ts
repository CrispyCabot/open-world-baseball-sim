import type { BuildingRecord } from '../buildings/BuildingRecord.js';
import { frameOf } from '../buildings/frame.js';
import { PARK_BLOCK, isCoreBlock } from '../layout.js';

/** The Sketchy Shop sits about this far from the station, so a getaway is a proper drive. */
const SHOP_DISTANCE = 260;
const STATION_WIDTH = 10;

function streetDoor(record: BuildingRecord): boolean {
  const side = record.building.door.side;
  return record.role === 'plain' && (side === 'north' || side === 'south');
}

/**
 * Picks the police station and the Sketchy Shop from the plain buildings left once every store is placed, so the
 * stores' seeded draw never changes. Both need a north or south door, which the curb lane in front of them uses.
 * The station is the biggest core building away from the park; the shop is an outer ring building a drive away.
 */
export function assignCrimePlaces(usable: readonly BuildingRecord[]) {
  const ring = (record: BuildingRecord) => Math.max(Math.abs(record.building.block.i - PARK_BLOCK.i), Math.abs(record.building.block.j - PARK_BLOCK.j));
  const area = (record: BuildingRecord) => record.building.w * record.building.d;
  const core = usable.filter((record) => streetDoor(record) && isCoreBlock(record.building.block.i, record.building.block.j) && frameOf(record.building).width >= STATION_WIDTH);
  const station = [...core].sort((a, b) => Number(ring(b) >= 2) - Number(ring(a) >= 2) || area(b) - area(a))[0];
  if (!station) return;
  station.role = 'police';
  const door = station.building.door;
  const away = (record: BuildingRecord) => Math.abs(Math.hypot(record.building.door.x - door.x, record.building.door.z - door.z) - SHOP_DISTANCE);
  const outer = usable.filter((record) => streetDoor(record) && !isCoreBlock(record.building.block.i, record.building.block.j));
  const shop = [...(outer.length ? outer : usable.filter(streetDoor))].sort((a, b) => away(a) - away(b))[0];
  if (shop) shop.role = 'sketchy';
}
