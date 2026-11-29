import { STORE_ECONOMY, type StoreKind } from '@owbs/shared';
import type { ShelfSpot } from './ShelfSpot.js';

/** Trays and boxes stand on the shelf board at this height below the slot, so a shrunk one is lowered onto it. */
const TRAY_BASE = -0.13;

/** Units side by side across the slot, centered, each shrunk to the scale. */
function side(count: number, gap: number, scale: number, base = 0): ShelfSpot[] {
  return Array.from({ length: count }, (_, index) => ({ x: (index - (count - 1) / 2) * gap, y: base * (1 - scale), scale }));
}

const LAYOUTS: Partial<Record<StoreKind, (count: number) => ShelfSpot[]>> = {
  grocery: (count) => side(count, 0.45, 0.7, TRAY_BASE),
  mechanic: (count) => side(count, 0.45, 0.7, TRAY_BASE),
  pizza: (count) => side(count, 0.44, 1, TRAY_BASE),
  glove: (count) => side(count, 0.3, 0.8),
  bat: (count) => Array.from({ length: count }, (_, index) => ({ x: 0, y: -0.08 + index * 0.12, scale: 1 })),
};

const cache = new Map<StoreKind, readonly ShelfSpot[]>();

/** One spot per unit a full slot of this kind holds, so the shelf always shows exactly the stock count. */
export function shelfSpots(kind: StoreKind): readonly ShelfSpot[] {
  const found = cache.get(kind);
  if (found) return found;
  const count = STORE_ECONOMY[kind].slotUnits;
  const spots = LAYOUTS[kind]?.(count) ?? side(count, 0.3, 1);
  cache.set(kind, spots);
  return spots;
}
