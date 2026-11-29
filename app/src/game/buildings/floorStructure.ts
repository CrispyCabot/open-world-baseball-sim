import type * as THREE from 'three';
import type { BuildingPlan } from './BuildingPlan.js';
import { bench, ceilingLights, plant } from './decor.js';
import type { FloorPlan } from './FloorPlan.js';
import { INTERIOR_FLOOR, PARTITION, SHELL_WALL, SLAB } from './planning.js';
import type { InteriorBuilder } from './InteriorBuilder.js';
import { interiorGlow, interiorPaint } from './interiorMaterials.js';
import type { LocalRect } from './LocalRect.js';
import { letteredSign, type SignAtlas } from './SignAtlas.js';

export const DOORWAY = 1.8;
export const DOORWAY_HEIGHT = 2.6;
const ELEVATOR_DOOR = 1.2;

/** A wall across v at a fixed s, from v0 to v1, with an optional doorway centred on it. */
export function wallAlongV(builder: InteriorBuilder, material: THREE.Material, s0: number, s1: number, v0: number, v1: number, y: number, top: number, doorway = 0) {
  if (doorway <= 0) {
    builder.block(material, s0, s1, y, top, v0, v1);
    return;
  }
  const mid = (v0 + v1) / 2;
  builder.block(material, s0, s1, y, top, v0, mid - doorway / 2);
  builder.block(material, s0, s1, y, top, mid + doorway / 2, v1);
  builder.block(material, s0, s1, y + DOORWAY_HEIGHT, top, mid - doorway / 2, mid + doorway / 2);
}

function frontSign(builder: InteriorBuilder, atlas: SignAtlas, rect: LocalRect, facing: 1 | -1, y: number, text: string, plate: string, ink: string) {
  const sign = atlas.sign(Math.min(2.6, rect.v1 - rect.v0 - 0.6), 0.55, letteredSign(text, plate, ink));
  if (!sign) return;
  const front = facing > 0 ? rect.s1 : rect.s0;
  builder.place(sign, front + facing * 0.02, y + DOORWAY_HEIGHT + 0.5, (rect.v0 + rect.v1) / 2, facing * (Math.PI / 2));
}

/**
 * The bones of one floor, shared by every building that has floors: floor and ceiling, the slab it stands on, the walls
 * between rooms with a doorway in each shop front, the elevator, lights and a little decoration. Rooms are dressed by the caller.
 */
export function buildFloorStructure(builder: InteriorBuilder, plan: BuildingPlan, floor: FloorPlan, atlas: SignAtlas) {
  const { width, depth } = plan.frame;
  const half = width / 2 - SHELL_WALL;
  const t = SHELL_WALL;
  const y = floor.y;
  const ceiling = y + INTERIOR_FLOOR - SLAB;
  const plaster = interiorPaint('#e9e4da');
  const tile = interiorPaint(floor.garage ? '#7d7f80' : '#cfc9bd', 0.7);
  builder.floor(tile, -half, half, t, depth - t, y + 0.01);
  builder.floor(interiorPaint('#f1eee8', 0.9, 0, 0.3), -half, half, t, depth - t, ceiling, true);
  if (floor.floor > 0) builder.solid(-half, half, y - SLAB, y, t, depth - t);
  builder.solid(-half, half, ceiling, ceiling + 0.1, t, depth - t);

  if (!floor.garage) {
    const rooms = [...floor.stores.map((store) => ({ rect: store.rect, facing: store.facing, open: true })), ...floor.blanks.map((blank) => ({ ...blank, open: false }))];
    for (const { rect, facing, open } of rooms) {
      const front = facing > 0 ? rect.s1 : rect.s0;
      wallAlongV(builder, plaster, Math.min(front, front - facing * PARTITION), Math.max(front, front - facing * PARTITION), rect.v0, rect.v1, y, ceiling, open ? DOORWAY : 0);
      builder.block(plaster, rect.s0, rect.s1, y, ceiling, rect.v0 - PARTITION / 2, rect.v0 + PARTITION / 2);
      if (!open) frontSign(builder, atlas, rect, facing, y, 'For lease', '#e9e4da', '#5b5f63');
    }
  }

  const e = floor.elevator;
  const steel = interiorPaint('#8f969d', 0.35, 0.6);
  const mid = (e.s0 + e.s1) / 2;
  builder.block(plaster, e.s0, mid - ELEVATOR_DOOR / 2, y, ceiling, e.v0, e.v0 + PARTITION);
  builder.block(plaster, mid + ELEVATOR_DOOR / 2, e.s1, y, ceiling, e.v0, e.v0 + PARTITION);
  builder.block(plaster, mid - ELEVATOR_DOOR / 2, mid + ELEVATOR_DOOR / 2, y + 2.3, ceiling, e.v0, e.v0 + PARTITION);
  builder.block(steel, mid - ELEVATOR_DOOR / 2, mid + ELEVATOR_DOOR / 2, y, y + 2.3, e.v0 + 0.02, e.v0 + PARTITION - 0.02);
  builder.block(interiorPaint('#2a2b2e'), mid - 0.01, mid + 0.01, y, y + 2.3, e.v0 - 0.005, e.v0 + 0.01, false);
  builder.block(plaster, e.s0 - PARTITION, e.s0, y, ceiling, e.v0, e.v1);
  builder.block(plaster, e.s1, e.s1 + PARTITION, y, ceiling, e.v0, e.v1);
  builder.block(interiorGlow('#f2c14e'), mid + ELEVATOR_DOOR / 2 + 0.15, mid + ELEVATOR_DOOR / 2 + 0.27, y + 1.1, y + 1.3, e.v0 - 0.03, e.v0, false);
  const label = atlas.sign(1.2, 0.3, letteredSign(floor.floor === 0 ? 'Ground floor' : `Floor ${floor.floor + 1}`, '#2a2b2e', '#f2c14e'));
  if (label) builder.place(label, mid, y + 2.55, e.v0 - 0.02, Math.PI);

  if (floor.garage) return;
  const corridorMid = (floor.corridor.s0 + floor.corridor.s1) / 2;
  ceilingLights(builder, corridorMid, t, e.v0, ceiling);
  plant(builder, -half + 0.5, t + 0.5, y);
  plant(builder, half - 0.5, t + 0.5, y);
  if (floor.floor > 0) bench(builder, 0, t + 0.45, y, true);
  else plant(builder, floor.corridor.s1 - 0.35, e.v0 - 0.45, y, 0.7);
}
