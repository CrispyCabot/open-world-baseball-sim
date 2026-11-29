import { plant } from '../buildings/decor.js';
import type { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import { interiorGlow, interiorPaint } from '../buildings/interiorMaterials.js';
import type { LocalRect } from '../buildings/LocalRect.js';
import { PARTITION, SHELL_WALL } from '../buildings/planning.js';
import type { HomeLook } from './HomeLook.js';
import type { HomePlan } from './HomePlan.js';
import type { LivingLayout } from './LivingLayout.js';
import { SPOT_LENGTH, SPOT_WIDTH } from './planHome.js';

const LINE = 0.1;
const LIGHT = '#fff1d6';

/** The floor's own surface over the shared tile, and paint and a skirting on the walls round it. */
function surfaces(builder: InteriorBuilder, home: HomePlan, y: number, ceiling: number, floor: { colour: string; roughness: number }, wall: string | null, skirting: string | null, band = ceiling, doorway = 0) {
  const { width, depth } = home.plan.frame;
  const half = width / 2 - SHELL_WALL;
  const t = SHELL_WALL;
  builder.floor(interiorPaint(floor.colour, floor.roughness), -half, half, t, depth - t, y + 0.015);
  const front: [number, number, number, number][] = doorway > 0 ? [
    [-half, -doorway / 2 - 0.16, t, t + 0.02],
    [doorway / 2 + 0.16, half, t, t + 0.02],
  ] : [[-half, half, t, t + 0.02]];
  const faces: [number, number, number, number][] = [
    ...front.filter(([s0, s1]) => s1 - s0 > 0.05),
    [-half, -half + 0.02, t, depth - t],
    [half - 0.02, half, t, depth - t],
    [-half, half, depth - t - 0.02, depth - t],
  ];
  for (const [s0, s1, v0, v1] of faces) {
    if (wall) builder.block(interiorPaint(wall), s0, s1, y, band, v0, v1, false);
    if (skirting) builder.block(interiorPaint(skirting), s0 - 0.01, s1 + 0.01, y, y + 0.12, v0 - 0.01, v1 + 0.01, false);
  }
}

/** The spaces either side of the elevator at the back, where storage can stand clear of the cars. */
function backCorners(home: HomePlan): LocalRect[] {
  const { width, depth } = home.plan.frame;
  const half = width / 2 - SHELL_WALL;
  const e = home.plan.floors[0]?.elevator;
  if (!e) return [];
  const back = depth - SHELL_WALL;
  return [
    { s0: -half, s1: e.s0 - PARTITION - 0.1, v0: e.v0, v1: back },
    { s0: e.s1 + PARTITION + 0.1, s1: half, v0: e.v0, v1: back },
  ].filter((corner) => corner.s1 - corner.s0 >= 0.7);
}

function ceilingPanel(builder: InteriorBuilder, s: number, v: number, ceiling: number, w: number, d: number, colour = LIGHT) {
  builder.block(interiorGlow(colour), s - w / 2, s + w / 2, ceiling - 0.04, ceiling, v - d / 2, v + d / 2, false);
}

/** The ground floor: a painted garage floor with the tier's spots marked, storage round the back and lights over the bays. */
export function dressHomeGarage(builder: InteriorBuilder, home: HomePlan, look: HomeLook, marked: number) {
  const floor = home.plan.floors[0];
  if (!floor) return;
  const y = floor.y;
  const ceiling = home.ceilings[0];
  const g = look.garage;
  surfaces(builder, home, y, ceiling, { colour: g.floor, roughness: g.roughness }, g.wall, g.wall ? '#2a2b2e' : null, y + 1.2, home.plan.door.width);
  const lines = interiorPaint(g.lines, 0.6, 0, 0.3);
  const spots = home.spots.slice(0, Math.max(1, marked));
  for (const spot of spots) {
    const { s, v } = spot;
    const front = v - SPOT_LENGTH / 2;
    const back = v + SPOT_LENGTH / 2;
    for (const side of [-1, 1]) builder.block(lines, s + (side * SPOT_WIDTH) / 2 - LINE / 2, s + (side * SPOT_WIDTH) / 2 + LINE / 2, y + 0.016, y + 0.024, front, back, false);
    builder.block(lines, s - SPOT_WIDTH / 2, s + SPOT_WIDTH / 2, y + 0.016, y + 0.024, back - LINE, back, false);
    if (g.stops) builder.block(interiorPaint(g.stops, 0.7), s - 0.65, s + 0.65, y, y + 0.12, back - 0.55, back - 0.4, false);
    if (g.strip) builder.block(interiorGlow(g.strip), s - SPOT_WIDTH / 2 + 0.1, s + SPOT_WIDTH / 2 - 0.1, y + 0.016, y + 0.03, back - 0.2, back - 0.12, false);
    ceilingPanel(builder, s, v, ceiling, 0.3, Math.min(3, SPOT_LENGTH - 1.4));
  }

  const steel = interiorPaint('#8f969d', 0.45, 0.5);
  const corners = backCorners(home);
  corners.forEach((corner, index) => {
    const deep = Math.min(0.55, corner.v1 - corner.v0);
    if (index === corners.length - 1 && g.workbench) {
      const wood = interiorPaint('#9a6b3f', 0.7);
      builder.block(steel, corner.s0 + 0.05, corner.s1 - 0.05, y, y + 0.86, corner.v1 - deep, corner.v1);
      builder.block(wood, corner.s0, corner.s1, y + 0.86, y + 0.92, corner.v1 - deep - 0.03, corner.v1, false);
      builder.block(interiorPaint('#4d5258', 0.8), corner.s0 + 0.05, corner.s1 - 0.05, y + 1.1, Math.min(y + 2, ceiling - 0.1), corner.v1 - 0.03, corner.v1, false);
      for (let n = 0; n < 4; n++) {
        const at = corner.s0 + ((n + 0.5) * (corner.s1 - corner.s0)) / 4;
        builder.block(interiorPaint(n % 2 ? '#c8423a' : '#d9dde2', 0.4, 0.6), at - 0.03, at + 0.03, y + 1.3 + (n % 2) * 0.2, y + 1.6 + (n % 2) * 0.2, corner.v1 - 0.08, corner.v1 - 0.03, false);
      }
      return;
    }
    const colour = g.cabinets ?? '#8f969d';
    const cabinet = interiorPaint(colour, g.cabinets ? 0.3 : 0.45, g.cabinets ? 0.2 : 0.5);
    const tall = Math.min(y + (g.cabinets ? 2.1 : 1.8), ceiling - 0.1);
    builder.block(cabinet, corner.s0 + 0.05, corner.s1 - 0.05, y, tall, corner.v1 - deep, corner.v1);
    for (const shelf of [0.6, 1.2]) builder.block(interiorPaint('#3a3d42', 0.6), corner.s0 + 0.06, corner.s1 - 0.06, y + shelf, y + shelf + 0.02, corner.v1 - deep - 0.01, corner.v1 - deep, false);
  });
  if (g.strip) {
    const { width, depth } = home.plan.frame;
    const half = width / 2 - SHELL_WALL;
    const strip = interiorGlow(g.strip);
    for (const side of [-1, 1]) builder.block(strip, side * half - 0.03, side * half + 0.03, ceiling - 0.12, ceiling - 0.06, SHELL_WALL + 0.2, depth - SHELL_WALL - 0.2, false);
  }
}

function bed(builder: InteriorBuilder, look: HomeLook, rect: LocalRect, y: number) {
  const b = look.bed;
  const { s0, s1, v0, v1 } = rect;
  const mid = (s0 + s1) / 2;
  if (b.headboard) builder.block(interiorPaint(b.headboard, 0.7), s0 - 0.04, s1 + 0.04, y, y + 1.15, v0, v0 + 0.08);
  builder.block(interiorPaint(b.frame, 0.6), s0, s1, y, y + 0.35, v0 + 0.05, v1);
  builder.block(interiorPaint(b.sheet, 0.9), s0 + 0.05, s1 - 0.05, y + 0.35, y + 0.55, v0 + 0.1, v1 - 0.05, false);
  builder.block(interiorPaint(b.blanket, 0.9), s0 + 0.02, s1 - 0.02, y + 0.52, y + 0.6, v0 + 0.8, v1 - 0.03, false);
  const pillows = s1 - s0 >= 1.5 ? [mid - (s1 - s0) / 4, mid + (s1 - s0) / 4] : [mid];
  for (const p of pillows) builder.block(interiorPaint('#ffffff', 0.9), p - 0.3, p + 0.3, y + 0.55, y + 0.68, v0 + 0.2, v0 + 0.55, false);
  if (!b.nightstands) return;
  for (const [a, z] of [
    [s0 - 0.5, s0 - 0.05],
    [s1 + 0.05, s1 + 0.5],
  ] as const) {
    builder.block(interiorPaint(b.frame, 0.6), a, z, y, y + 0.55, v0, v0 + 0.45);
    builder.block(interiorGlow('#ffe2a8'), (a + z) / 2 - 0.09, (a + z) / 2 + 0.09, y + 0.75, y + 0.95, v0 + 0.13, v0 + 0.31, false);
    builder.block(interiorPaint('#3a3d42', 0.5), (a + z) / 2 - 0.02, (a + z) / 2 + 0.02, y + 0.55, y + 0.75, v0 + 0.2, v0 + 0.24, false);
  }
}

function kitchen(builder: InteriorBuilder, look: HomeLook, layout: LivingLayout, room: LocalRect, y: number, ceiling: number) {
  const k = look.kitchen;
  const { s0, s1 } = layout.kitchen;
  const v0 = room.v0;
  const fridgeEnd = s0 + 0.8;
  builder.block(interiorPaint(k.fridge, 0.35, 0.4), s0 + 0.02, fridgeEnd - 0.02, y, Math.min(y + 1.9, ceiling - 0.05), v0, v0 + 0.72);
  builder.block(interiorPaint('#3a3d42', 0.4, 0.5), fridgeEnd - 0.12, fridgeEnd - 0.08, y + 0.9, y + 1.5, v0 + 0.72, v0 + 0.76, false);
  builder.block(interiorPaint(k.cabinet, 0.5), fridgeEnd, s1, y, y + 0.88, v0, v0 + 0.6);
  builder.block(interiorPaint(k.top, 0.35), fridgeEnd - 0.01, s1 + 0.02, y + 0.88, y + 0.92, v0, v0 + 0.63, false);
  const stove = s1 - 0.4;
  builder.block(interiorPaint('#1c1d20', 0.3), stove - 0.3, stove + 0.3, y + 0.92, y + 0.93, v0 + 0.05, v0 + 0.55, false);
  builder.block(interiorPaint('#8f969d', 0.3, 0.7), fridgeEnd + 0.3, fridgeEnd + 0.8, y + 0.915, y + 0.93, v0 + 0.12, v0 + 0.45, false);
  if (k.upper) {
    builder.block(interiorPaint(k.cabinet, 0.5), fridgeEnd, s1, Math.min(y + 1.5, ceiling - 0.8), Math.min(y + 2.2, ceiling - 0.05), v0, v0 + 0.35, false);
    builder.block(interiorGlow('#fff1d6'), fridgeEnd + 0.05, s1 - 0.05, Math.min(y + 1.48, ceiling - 0.82), Math.min(y + 1.5, ceiling - 0.8), v0 + 0.05, v0 + 0.3, false);
  }
  if (k.island && room.v1 - room.v0 >= 5.5 && Math.min(s1, layout.sofa.s0 - 0.4) - fridgeEnd >= 1.4) {
    const a = fridgeEnd + 0.1;
    const z = Math.min(s1, a + 2.2, layout.sofa.s0 - 0.4);
    builder.block(interiorPaint(k.cabinet, 0.5), a, z, y, y + 0.88, v0 + 1.5, v0 + 2.3);
    builder.block(interiorPaint(k.top, 0.3), a - 0.05, z + 0.05, y + 0.88, y + 0.93, v0 + 1.45, v0 + 2.45, false);
    for (let n = 0; n < 3; n++) {
      const at = a + ((n + 0.5) * (z - a)) / 3;
      builder.block(interiorPaint('#1c1d20', 0.5, 0.4), at - 0.18, at + 0.18, y + 0.6, y + 0.66, v0 + 2.55, v0 + 2.9);
    }
  }
}

function lounge(builder: InteriorBuilder, look: HomeLook, layout: LivingLayout, room: LocalRect, y: number) {
  const { tv, sofa, table } = layout;
  const size = look.tv.size;
  const s0 = room.s0;
  const standHalf = Math.max(size / 2, 0.6);
  builder.block(interiorPaint(look.tv.stand, 0.6), s0, s0 + 0.45, y, y + 0.5, tv.v - standHalf, tv.v + standHalf);
  const bottom = y + 0.95;
  const top = bottom + size * 0.56;
  builder.block(interiorPaint('#141518', 0.4), s0 + 0.03, s0 + 0.09, bottom - 0.04, top + 0.04, tv.v - size / 2 - 0.04, tv.v + size / 2 + 0.04, false);
  builder.block(interiorGlow('#2f5a80'), s0 + 0.09, s0 + 0.1, bottom, top, tv.v - size / 2, tv.v + size / 2, false);

  if (look.rug) builder.block(interiorPaint(look.rug, 0.95), table.s0 - 0.6, sofa.s1 + 0.05, y + 0.016, y + 0.03, sofa.v0 - 0.2, sofa.v1 + 0.2, false);
  const body = interiorPaint(look.sofa.colour, 0.9);
  const cushion = interiorPaint(look.sofa.cushion, 0.9);
  builder.block(body, sofa.s0, sofa.s1, y, y + 0.42, sofa.v0, sofa.v1);
  builder.block(body, sofa.s1 - 0.22, sofa.s1, y + 0.42, y + 0.88, sofa.v0, sofa.v1, false);
  for (const v of [sofa.v0, sofa.v1 - 0.18]) builder.block(body, sofa.s0, sofa.s1, y + 0.42, y + 0.62, v, v + 0.18, false);
  const seats = Math.max(1, Math.round((sofa.v1 - sofa.v0 - 0.36) / 0.7));
  const span = (sofa.v1 - sofa.v0 - 0.36) / seats;
  for (let n = 0; n < seats; n++) {
    const v = sofa.v0 + 0.18 + n * span;
    builder.block(cushion, sofa.s0 + 0.04, sofa.s1 - 0.24, y + 0.42, y + 0.52, v + 0.02, v + span - 0.02, false);
  }
  builder.block(interiorPaint(look.tv.stand, 0.5), table.s0, table.s1, y + 0.36, y + 0.42, table.v0, table.v1);
  for (const [a, b] of [
    [table.s0 + 0.05, table.v0 + 0.05],
    [table.s1 - 0.1, table.v0 + 0.05],
    [table.s0 + 0.05, table.v1 - 0.1],
    [table.s1 - 0.1, table.v1 - 0.1],
  ] as const) builder.block(interiorPaint('#2a2b2e', 0.5), a, a + 0.05, y, y + 0.36, b, b + 0.05, false);
  const ps = (table.s0 + table.s1) / 2;
  const pv = (table.v0 + table.v1) / 2;
  builder.block(interiorPaint('#1b1c1f', 0.4), ps - 0.09, ps + 0.09, y + 0.42, y + 0.47, pv - 0.12, pv + 0.12, false);
  builder.block(interiorPaint('#c0392b', 0.5), ps - 0.05, ps + 0.05, y + 0.47, y + 0.51, pv - 0.13, pv + 0.13, false);

  const chair = layout.armchair;
  if (chair) {
    builder.block(body, chair.s0, chair.s1, y, y + 0.42, chair.v0, chair.v1);
    builder.block(body, chair.s0, chair.s1, y + 0.42, y + 0.85, chair.v1 - 0.2, chair.v1, false);
    builder.block(cushion, chair.s0 + 0.08, chair.s1 - 0.08, y + 0.42, y + 0.5, chair.v0 + 0.05, chair.v1 - 0.22, false);
  }
  const dining = layout.dining;
  if (dining) {
    const wood = interiorPaint(look.tv.stand, 0.55);
    builder.block(wood, dining.s0, dining.s1, y + 0.72, y + 0.77, dining.v0, dining.v1);
    builder.block(wood, (dining.s0 + dining.s1) / 2 - 0.08, (dining.s0 + dining.s1) / 2 + 0.08, y, y + 0.72, (dining.v0 + dining.v1) / 2 - 0.08, (dining.v0 + dining.v1) / 2 + 0.08, false);
    for (const s of [dining.s0 + 0.35, dining.s1 - 0.35]) {
      for (const [v0, v1, back] of [
        [dining.v0 - 0.5, dining.v0 - 0.08, dining.v0 - 0.5],
        [dining.v1 + 0.08, dining.v1 + 0.5, dining.v1 + 0.44],
      ] as const) {
        builder.block(wood, s - 0.21, s + 0.21, y + 0.42, y + 0.46, v0, v1);
        builder.block(wood, s - 0.21, s + 0.21, y + 0.46, y + 0.95, back, back + 0.06, false);
      }
    }
  }
}

/** The floor above the garage: kitchen, bed, TV and sofa, with the tier's floor, walls, lights and extras. */
export function dressHomeLiving(builder: InteriorBuilder, home: HomePlan, look: HomeLook, layout: LivingLayout) {
  const floor = home.plan.floors[1];
  if (!floor) return;
  const y = floor.y;
  const ceiling = home.ceilings[1];
  const room = home.living;
  surfaces(builder, home, y, ceiling, look.floor, look.wall.colour, look.wall.skirting);
  kitchen(builder, look, layout, room, y, ceiling);
  bed(builder, look, layout.bed, y);
  lounge(builder, look, layout, room, y);

  const panels = look.lights === 1 ? [[(room.s0 + room.s1) / 2, (room.v0 + room.v1) / 2]] : [
    [(layout.kitchen.s0 + layout.kitchen.s1) / 2, room.v0 + 1.4],
    [(layout.bed.s0 + layout.bed.s1) / 2, layout.bed.v1 - 0.6],
    [(layout.sofa.s0 + room.s0) / 2 + 0.5, layout.tv.v],
  ].slice(0, look.lights);
  for (const [s, v] of panels) if (s !== undefined && v !== undefined) ceilingPanel(builder, s, v, ceiling, look.lights === 1 ? 0.35 : 0.9, look.lights === 1 ? 0.35 : 0.6);
  if (look.cove) {
    const cove = interiorGlow(look.cove);
    const { s0, s1, v0 } = room;
    builder.block(cove, s0 + 0.05, s1 - 0.05, ceiling - 0.1, ceiling - 0.05, v0 + 0.03, v0 + 0.08, false);
    for (const s of [s0 + 0.03, s1 - 0.08]) builder.block(cove, s, s + 0.05, ceiling - 0.1, ceiling - 0.05, v0 + 0.05, home.plan.frame.depth - SHELL_WALL - 0.05, false);
    builder.block(cove, layout.bed.s0, layout.bed.s1, y + 1.1, y + 1.14, room.v0 + 0.08, room.v0 + 0.1, false);
  }

  const wallArt = look.art.length ? [0.45, 0.72, 0.3].map((share) => room.v0 + (room.v1 - room.v0) * share).filter((v) => v > layout.bed.v1 + 0.6 && v < room.v1 - 0.5) : [];
  look.art.slice(0, wallArt.length).forEach((colour, index) => {
    const v = wallArt[index] ?? room.v1;
    const s = room.s1;
    builder.block(interiorPaint('#2a2522', 0.6), s - 0.04, s, y + 1.25, y + 2.0, v - 0.45, v + 0.45, false);
    builder.block(interiorPaint(colour, 0.8), s - 0.05, s - 0.04, y + 1.32, y + 1.93, v - 0.38, v + 0.38, false);
  });
  const pots: [number, number][] = [
    [room.s1 - 0.4, room.v1 - 0.4],
    [room.s0 + 0.4, room.v1 - 0.4],
    [layout.sofa.s1 + 0.45, layout.sofa.v0 + 0.3],
    [layout.kitchen.s1 + 0.4, room.v0 + 0.4],
  ];
  const taken: LocalRect[] = [
    { s0: layout.kitchen.s0, s1: layout.kitchen.s1, v0: room.v0, v1: room.v0 + (look.kitchen.island ? 2.9 : 0.75) },
    { s0: layout.bed.s0 - 0.55, s1: layout.bed.s1 + 0.55, v0: layout.bed.v0, v1: layout.bed.v1 },
    { s0: room.s0, s1: room.s0 + 0.5, v0: layout.tv.v - Math.max(look.tv.size / 2, 0.6), v1: layout.tv.v + Math.max(look.tv.size / 2, 0.6) },
    layout.sofa,
    layout.table,
    ...(layout.armchair ? [layout.armchair] : []),
    ...(layout.dining ? [{ s0: layout.dining.s0, s1: layout.dining.s1, v0: layout.dining.v0 - 0.5, v1: layout.dining.v1 + 0.5 }] : []),
  ];
  const free = (s: number, v: number) => taken.every((rect) => s + 0.35 < rect.s0 || s - 0.35 > rect.s1 || v + 0.35 < rect.v0 || v - 0.35 > rect.v1);
  pots
    .filter(([s, v]) => free(s, v))
    .slice(0, look.plants)
    .forEach(([s, v]) => plant(builder, s, v, y, 0.75));
}
