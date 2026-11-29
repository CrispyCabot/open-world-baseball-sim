import { STORE_KIND_NAMES } from '@owbs/shared';
import type * as THREE from 'three';
import { ceilingLights } from '../buildings/decor.js';
import { DOORWAY_HEIGHT } from '../buildings/floorStructure.js';
import { INTERIOR_FLOOR, SLAB } from '../buildings/planning.js';
import type { FloorPlan } from '../buildings/FloorPlan.js';
import type { LocalRect } from '../buildings/LocalRect.js';
import type { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import { interiorGlow, interiorPaint } from '../buildings/interiorMaterials.js';
import { letteredSign, type SignAtlas } from '../buildings/SignAtlas.js';
import type { StoreFrontPlan } from '../buildings/StoreFrontPlan.js';
import { dressBarber } from './barber.js';
import { pizzaSign } from './signs.js';
import { KIND_ACCENTS, TIER_THEMES } from './themes.js';

const PANEL = 0.04;
/** Half the width of a display island, trim included. */
export const ISLAND_HALF = 0.55;

/** A shelf board under every wall slot, sticking out from the wall the slot hangs on. */
export function shelves(builder: InteriorBuilder, store: StoreFrontPlan, y: number, paint: string) {
  const board = interiorPaint(paint, 0.7);
  for (const slot of store.slots) {
    const top = y + slot.y - 0.15;
    const outS = Math.round(Math.sin(slot.heading));
    const outV = Math.round(Math.cos(slot.heading));
    const along = outS === 0;
    const backS = slot.s - outS * 0.22;
    const backV = slot.v - outV * 0.22;
    const s0 = along ? slot.s - 0.45 : Math.min(backS, backS + outS * 0.36);
    const s1 = along ? slot.s + 0.45 : Math.max(backS, backS + outS * 0.36);
    const v0 = along ? Math.min(backV, backV + outV * 0.36) : slot.v - 0.45;
    const v1 = along ? Math.max(backV, backV + outV * 0.36) : slot.v + 0.45;
    builder.block(board, s0, s1, top - 0.03, top, v0, v1, false);
  }
}

/**
 * Dresses a floor-filling shop for its tier: panelled walls, floor, shelves under the wall slots, two display islands,
 * a counter by the way in, rows of lights and the name on the wall facing the elevator.
 */
export function dressStore(builder: InteriorBuilder, floor: FloorPlan, store: StoreFrontPlan, tier: number, atlas: SignAtlas) {
  const theme = TIER_THEMES[tier] ?? TIER_THEMES[0];
  if (!theme) return;
  const accent = KIND_ACCENTS[store.kind];
  const { rect } = store;
  const y = floor.y;
  const { s0, s1, v0, v1 } = rect;
  const ceiling = y + INTERIOR_FLOOR - SLAB;
  const wall = interiorPaint(theme.wall, 0.85, 0, theme.glow);
  const trim = interiorPaint(theme.trim, 0.4, tier >= 2 ? 0.6 : 0, theme.glow);
  const stripe = interiorPaint(accent, 0.6, 0, 0.3);

  builder.floor(interiorPaint(theme.floor, tier >= 3 ? 0.25 : 0.75, 0, theme.glow), s0, s1, v0, v1, y + 0.02);
  const walls: [LocalRect, LocalRect][] = [
    [{ s0, s1: s0 + PANEL, v0, v1 }, { s0: s0 + PANEL, s1: s0 + PANEL + 0.02, v0, v1 }],
    [{ s0: s1 - PANEL, s1, v0, v1 }, { s0: s1 - PANEL - 0.02, s1: s1 - PANEL, v0, v1 }],
    [{ s0, s1, v0: v1 - PANEL, v1 }, { s0, s1, v0: v1 - PANEL - 0.02, v1: v1 - PANEL }],
  ];
  for (const [panel, face] of walls) {
    builder.block(wall, panel.s0, panel.s1, y, ceiling, panel.v0, panel.v1, false);
    builder.block(stripe, face.s0, face.s1, y + 2.25, y + 2.4, face.v0, face.v1, false);
    if (tier >= 1) builder.block(trim, face.s0, face.s1, y + 0.02, y + 0.14, face.v0, face.v1, false);
  }
  if (store.kind === 'barber') dressBarber(builder, store, y);
  else {
    shelves(builder, store, y, theme.shelf);
    islands(builder, floor, store, y, interiorPaint(theme.shelf, 0.7), trim);
  }

  const { s, v } = store.counter;
  const counter = interiorPaint(theme.counter, 0.5, tier >= 3 ? 0.7 : 0.1, theme.glow);
  builder.block(counter, s - 0.6, s + 0.6, y, y + 1.0, v - 0.3, v + 0.3);
  builder.block(trim, s - 0.65, s + 0.65, y + 1.0, y + 1.06, v - 0.34, v + 0.34, false);
  builder.block(interiorPaint('#2a2b2e', 0.5, 0.3), s - 0.2, s + 0.15, y + 1.06, y + 1.3, v - 0.12, v + 0.12, false);
  builder.block(interiorGlow(accent), s - 0.16, s + 0.11, y + 1.2, y + 1.27, v + 0.121, v + 0.125, false);
  const lanes = Math.max(1, Math.round((s1 - s0) / 5));
  for (let n = 0; n < lanes; n++) ceilingLights(builder, s0 + ((n + 0.5) * (s1 - s0)) / lanes, v0, v1, ceiling, 3.5);

  const text = store.kind === 'pizza' ? STORE_KIND_NAMES.pizza : store.name;
  const sign = atlas.sign(Math.min(4, s1 - s0 - 2), 0.7, store.kind === 'pizza' ? pizzaSign() : letteredSign(text, accent, '#ffffff'));
  if (sign) builder.place(sign, 0, y + DOORWAY_HEIGHT + 0.55, v0 + 0.03, 0);
}

/** Where the two low display islands go either side of the middle lane, clear of the door, the counter and the elevator; none in a small room. */
export function islandSpots(floor: FloorPlan, store: StoreFrontPlan): { s: number; near: number; far: number }[] {
  const { s0, s1, v0 } = store.rect;
  const far = floor.elevator.v0 - 2.2;
  const near = v0 + 3.2;
  if (far - near < 2) return [];
  return [-1, 1]
    .map((side) => side * ((s1 - s0) / 4))
    .filter((centre) => Math.abs(centre) - ISLAND_HALF >= 1.6 && Math.abs(centre) + ISLAND_HALF <= (s1 - s0) / 2 - 1.4)
    .map((centre) => ({ s: centre, near, far }));
}

function islands(builder: InteriorBuilder, floor: FloorPlan, store: StoreFrontPlan, y: number, board: THREE.Material, trim: THREE.Material) {
  for (const { s: centre, near, far } of islandSpots(floor, store)) {
    builder.block(board, centre - 0.5, centre + 0.5, y, y + 1.1, near, far);
    builder.block(trim, centre - ISLAND_HALF, centre + ISLAND_HALF, y + 1.1, y + 1.15, near - 0.05, far + 0.05, false);
  }
}
