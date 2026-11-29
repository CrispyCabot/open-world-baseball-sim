import { STORE_KIND_NAMES } from '@owbs/shared';
import { ceilingLights } from '../buildings/decor.js';
import { DOORWAY_HEIGHT } from '../buildings/floorStructure.js';
import { INTERIOR_FLOOR, PARTITION, SLAB } from '../buildings/planning.js';
import type { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import { interiorGlow, interiorPaint } from '../buildings/interiorMaterials.js';
import { letteredSign, type SignAtlas } from '../buildings/SignAtlas.js';
import type { StoreFrontPlan } from '../buildings/StoreFrontPlan.js';
import { dressBarber } from './barber.js';
import { pizzaSign } from './signs.js';
import { KIND_ACCENTS, TIER_THEMES } from './themes.js';

const PANEL = 0.04;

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

/** Dresses a shop's room for its tier: panelled walls, floor, shelves, a counter and the name over the door. */
export function dressStore(builder: InteriorBuilder, store: StoreFrontPlan, tier: number, y: number, atlas: SignAtlas) {
  const theme = TIER_THEMES[tier] ?? TIER_THEMES[0];
  if (!theme) return;
  const accent = KIND_ACCENTS[store.kind];
  const { rect, facing } = store;
  const back = facing > 0 ? rect.s0 : rect.s1;
  const front = facing > 0 ? rect.s1 - PARTITION : rect.s0 + PARTITION;
  const s0 = Math.min(back, front);
  const s1 = Math.max(back, front);
  const v0 = rect.v0 + PARTITION / 2;
  const v1 = rect.v1 - PARTITION / 2;
  const ceiling = y + INTERIOR_FLOOR - SLAB;
  const wall = interiorPaint(theme.wall, 0.85, 0, theme.glow);
  const trim = interiorPaint(theme.trim, 0.4, tier >= 2 ? 0.6 : 0, theme.glow);

  builder.floor(interiorPaint(theme.floor, tier >= 3 ? 0.25 : 0.75, 0, theme.glow), s0, s1, v0, v1, y + 0.02);
  builder.block(wall, back + (facing > 0 ? 0 : -PANEL), back + (facing > 0 ? PANEL : 0), y, ceiling, v0, v1, false);
  builder.block(wall, s0, s1, y, ceiling, v0, v0 + PANEL, false);
  builder.block(wall, s0, s1, y, ceiling, v1 - PANEL, v1, false);
  const stripe = interiorPaint(accent, 0.6, 0, 0.3);
  builder.block(stripe, back + (facing > 0 ? PANEL : -PANEL - 0.02), back + (facing > 0 ? PANEL + 0.02 : -PANEL), y + 2.25, y + 2.4, v0, v1, false);
  builder.block(stripe, s0, s1, y + 2.25, y + 2.4, v0 + PANEL, v0 + PANEL + 0.02, false);
  builder.block(stripe, s0, s1, y + 2.25, y + 2.4, v1 - PANEL - 0.02, v1 - PANEL, false);
  if (tier >= 1) {
    builder.block(trim, s0, s1, y + 0.02, y + 0.14, v0 + PANEL, v0 + PANEL + 0.03, false);
    builder.block(trim, s0, s1, y + 0.02, y + 0.14, v1 - PANEL - 0.03, v1 - PANEL, false);
  }
  if (store.kind === 'barber') dressBarber(builder, store, y);
  else shelves(builder, store, y, theme.shelf);

  const { s, v } = store.counter;
  const counter = interiorPaint(theme.counter, 0.5, tier >= 3 ? 0.7 : 0.1, theme.glow);
  builder.block(counter, s - 0.6, s + 0.6, y, y + 1.0, v - 0.3, v + 0.3);
  builder.block(trim, s - 0.65, s + 0.65, y + 1.0, y + 1.06, v - 0.34, v + 0.34, false);
  builder.block(interiorPaint('#2a2b2e', 0.5, 0.3), s - 0.2, s + 0.15, y + 1.06, y + 1.3, v - 0.12, v + 0.12, false);
  builder.block(interiorGlow(accent), s - 0.16, s + 0.11, y + 1.2, y + 1.27, v + 0.121, v + 0.125, false);
  ceilingLights(builder, (s0 + s1) / 2, v0, v1, ceiling, 3);

  const outside = facing > 0 ? rect.s1 + 0.02 : rect.s0 - 0.02;
  const width = Math.min(2.8, v1 - v0 - 0.4);
  const text = store.kind === 'pizza' ? STORE_KIND_NAMES.pizza : store.name;
  const sign = atlas.sign(width, 0.6, store.kind === 'pizza' ? pizzaSign() : letteredSign(text, accent, '#ffffff'));
  if (sign) builder.place(sign, outside, y + DOORWAY_HEIGHT + 0.5, (v0 + v1) / 2, facing * (Math.PI / 2));
}
