import type { BuildingPlan } from './BuildingPlan.js';
import type { FloorPlan } from './FloorPlan.js';
import { INTERIOR_FLOOR, PARTITION, SHELL_WALL, SLAB } from './planning.js';
import type { InteriorBuilder } from './InteriorBuilder.js';
import { interiorGlow, interiorPaint } from './interiorMaterials.js';
import { letteredSign, type SignAtlas } from './SignAtlas.js';

export const DOORWAY_HEIGHT = 2.6;
const ELEVATOR_DOOR = 1.2;

/**
 * The bones of one floor, shared by every building that has floors: floor and ceiling, the slab it stands on and the
 * elevator. Each floor is one room, dressed by the caller. A floor lower than the usual storey passes its own ceiling.
 */
export function buildFloorStructure(builder: InteriorBuilder, plan: BuildingPlan, floor: FloorPlan, atlas: SignAtlas, ceiling = floor.y + INTERIOR_FLOOR - SLAB) {
  const { width, depth } = plan.frame;
  const half = width / 2 - SHELL_WALL;
  const t = SHELL_WALL;
  const y = floor.y;
  const plaster = interiorPaint('#e9e4da');
  const tile = interiorPaint(floor.garage ? '#7d7f80' : '#cfc9bd', 0.7);
  builder.floor(tile, -half, half, t, depth - t, y + 0.01);
  builder.floor(interiorPaint('#f1eee8', 0.9, 0, 0.3), -half, half, t, depth - t, ceiling, true);
  if (floor.floor > 0) builder.solid(-half, half, y - SLAB, y, t, depth - t);
  builder.solid(-half, half, ceiling, ceiling + 0.1, t, depth - t);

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
}
