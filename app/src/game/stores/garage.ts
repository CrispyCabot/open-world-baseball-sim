import type { FloorPlan } from '../buildings/FloorPlan.js';
import { INTERIOR_FLOOR, SLAB } from '../buildings/floorPlan.js';
import type { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import { interiorGlow, interiorPaint } from '../buildings/interiorMaterials.js';
import { ceilingLights } from '../buildings/decor.js';
import type { StoreFrontPlan } from '../buildings/StoreFrontPlan.js';
import { shelves } from './dressStore.js';
import { TIER_THEMES } from './themes.js';

/** The mechanic's ground floor: a painted bay with a two-post lift, tool chests, tyres, parts shelves and a counter. */
export function dressGarage(builder: InteriorBuilder, floor: FloorPlan, store: StoreFrontPlan, tier: number) {
  const bay = floor.garage;
  if (!bay) return;
  const theme = TIER_THEMES[tier] ?? TIER_THEMES[0];
  if (!theme) return;
  const y = floor.y;
  const ceiling = y + INTERIOR_FLOOR - SLAB;
  const paint = interiorPaint('#e1a93c', 0.6, 0, 0.3);
  const { s, v } = bay;
  for (const side of [-1, 1]) builder.block(paint, s + side * 1.55 - 0.06, s + side * 1.55 + 0.06, y + 0.012, y + 0.02, v - 2.8, v + 2.8, false);
  builder.block(paint, s - 1.55, s + 1.55, y + 0.012, y + 0.02, v + 2.74, v + 2.86, false);
  const steel = interiorPaint('#c8423a', 0.4, 0.4, 0.2);
  for (const side of [-1, 1]) {
    builder.block(steel, s + side * 1.75 - 0.12, s + side * 1.75 + 0.12, y, y + 2.9, v - 0.12, v + 0.12);
    builder.block(interiorPaint('#3a3d42', 0.5, 0.5), s + side * 1.6 - 0.05, s + side * 1.6 + 0.05, y + 0.25, y + 0.32, v - 0.9, v + 0.9, false);
  }
  builder.block(steel, s - 1.87, s + 1.87, y + 2.9, y + 3.05, v - 0.12, v + 0.12, false);

  const rect = store.rect;
  const chest = interiorPaint('#c8302a', 0.45, 0.3, 0.2);
  for (let n = 0; n < 2; n++) {
    const cs = rect.s1 - 0.45;
    const cv = rect.v0 + 1.4 + n * 1.1;
    builder.block(chest, cs - 0.35, cs + 0.35, y, y + 1.05, cv - 0.45, cv + 0.45);
    for (let d = 0; d < 4; d++) builder.block(interiorPaint('#d9dde2', 0.3, 0.8), cs - 0.36, cs - 0.35, y + 0.2 + d * 0.22, y + 0.24 + d * 0.22, cv - 0.2, cv + 0.2, false);
  }
  const rubber = interiorPaint('#25211e', 0.9);
  for (let n = 0; n < 3; n++) builder.block(rubber, rect.s0 + 0.25, rect.s0 + 0.95, y + n * 0.24, y + n * 0.24 + 0.22, rect.v0 + 0.3, rect.v0 + 1.0, n === 0);
  shelves(builder, store, y, '#8f969d');

  const { s: cs, v: cv } = store.counter;
  const counter = interiorPaint(theme.counter, 0.5, 0.2, theme.glow);
  builder.block(counter, cs - 0.6, cs + 0.6, y, y + 1.0, cv - 0.3, cv + 0.3);
  builder.block(interiorGlow('#e1a93c'), cs - 0.16, cs + 0.11, y + 1.0, y + 1.04, cv - 0.1, cv + 0.1, false);
  ceilingLights(builder, s, rect.v0 + 1, rect.v1 - 2.6, ceiling, 4);
}
