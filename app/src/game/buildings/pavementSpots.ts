import type { Area } from '../Area.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { BuildingRecord } from './BuildingRecord.js';
import { frameOf, toWorld } from './frame.js';
import type { PavementSpot } from './PavementSpot.js';
import { blockedAreas } from './registry.js';

/** Metres a spot keeps from ground the ballpark can grow over. */
const FROM_BALLPARK = 25;

function outside(x: number, z: number, area: Area): number {
  return Math.hypot(Math.max(area.x0 - x, 0, x - area.x1), Math.max(area.z0 - z, 0, z - area.z1));
}

/** The pavement beside a plain building's door: deterministic, so every load of a city finds the same spots. */
function spotAt(record: BuildingRecord): PavementSpot {
  const frame = frameOf(record.building);
  const at = toWorld(frame, Math.min(1.8, frame.width / 2 - 0.5), -1.8);
  return { id: record.id, x: at.x, z: at.z, heading: frame.heading + Math.PI };
}

/** A spot outside every plain, usable building off the plots and clear of the ground the ballpark grows into, sorted by id. */
export function pavementSpots(records: readonly BuildingRecord[]): PavementSpot[] {
  const blocked = blockedAreas();
  return records
    .filter((record) => record.usable && record.plot === null && record.role === 'plain')
    .map(spotAt)
    .filter((spot) => blocked.every((area) => outside(spot.x, spot.z, area) >= FROM_BALLPARK))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Up to count spots from pool by farthest-point sampling: each as far as it can be from the others and from what away measures. */
export function spreadSpots<T extends GroundPoint>(pool: readonly T[], count: number, away: (spot: T) => number): T[] {
  const chosen: T[] = [];
  while (chosen.length < count && chosen.length < pool.length) {
    let best: T | null = null;
    let bestGap = -1;
    for (const spot of pool) {
      if (chosen.includes(spot)) continue;
      const gap = Math.min(away(spot), ...chosen.map((other) => Math.hypot(spot.x - other.x, spot.z - other.z)));
      if (gap > bestGap) {
        best = spot;
        bestGap = gap;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen;
}
