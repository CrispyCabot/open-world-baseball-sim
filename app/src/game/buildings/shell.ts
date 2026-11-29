import * as THREE from 'three';
import { BAY_WIDTH, FLOOR_HEIGHT } from '../City.js';
import { FACADE_BAYS } from '../textures.js';
import type { BuildingPlan } from './BuildingPlan.js';
import { SHELL_WALL } from './planning.js';
import { InteriorBuilder } from './InteriorBuilder.js';
import { interiorPaint } from './interiorMaterials.js';
import type { ShellMaterials } from './ShellMaterials.js';

const SPAN = BAY_WIDTH * FACADE_BAYS;
const RISE = FLOOR_HEIGHT * FACADE_BAYS;
/** BoxGeometry face order: +x, -x, +y, -y, +z, -z. */
const FACE = { ps: 0, ns: 1, py: 2, ny: 3, pv: 4, nv: 5 } as const;
const ROOF = 0.3;

/** One slab of a wall, the facade outside, plaster on the given inner face, its UVs pinned to the building so windows line up. */
function wall(
  builder: InteriorBuilder,
  materials: ShellMaterials,
  inner: keyof typeof FACE,
  s0: number,
  s1: number,
  y0: number,
  y1: number,
  v0: number,
  v1: number,
) {
  const plaster = interiorPaint('#e9e4da');
  const faces: THREE.Material[] = Array.from({ length: 6 }, () => materials.facade);
  faces[FACE[inner]] = plaster;
  const mesh = builder.block(faces, s0, s1, y0, y1, v0, v1);
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const base = builder.frame.base;
  for (let n = 0; n < position.count; n++) {
    const s = position.getX(n) + mesh.position.x;
    const y = position.getY(n) + mesh.position.y;
    const v = position.getZ(n) + mesh.position.z;
    const along = { ps: v, ns: builder.frame.depth - v, pv: builder.frame.width / 2 - s, nv: s + builder.frame.width / 2, py: 0, ny: 0 }[inner];
    uv.setXY(n, along / SPAN, (y - base) / RISE);
  }
  uv.needsUpdate = true;
}

/**
 * The outside of an enterable building in place of the city's solid box: four walls with a doorway in the front, a roof,
 * a dark door frame and colliders that let the player walk in. Returns the builder; signs are added by the caller.
 */
export function buildShell(plan: BuildingPlan, materials: ShellMaterials): InteriorBuilder {
  const builder = new InteriorBuilder(plan.frame, true);
  const { width, depth, base, height } = plan.frame;
  const half = width / 2;
  const top = base + height;
  const door = plan.door;
  const t = SHELL_WALL;
  wall(builder, materials, 'pv', -half, -door.width / 2, base, top, 0, t);
  wall(builder, materials, 'pv', door.width / 2, half, base, top, 0, t);
  wall(builder, materials, 'pv', -door.width / 2, door.width / 2, base + door.height, top, 0, t);
  wall(builder, materials, 'nv', -half, half, base, top, depth - t, depth);
  wall(builder, materials, 'ps', -half, -half + t, base, top, t, depth - t);
  wall(builder, materials, 'ns', half - t, half, base, top, t, depth - t);
  const roofFaces: THREE.Material[] = Array.from({ length: 6 }, () => materials.roof);
  roofFaces[FACE.ny] = interiorPaint('#d9d4ca');
  builder.block(roofFaces, -half + t, half - t, top - ROOF, top, t, depth - t);

  const jamb = 0.14;
  const w = door.width / 2;
  builder.block(materials.trim, -w - jamb, -w, base, base + door.height + jamb, -0.06, t + 0.02, false);
  builder.block(materials.trim, w, w + jamb, base, base + door.height + jamb, -0.06, t + 0.02, false);
  builder.block(materials.trim, -w - jamb, w + jamb, base + door.height, base + door.height + jamb, -0.06, t + 0.02, false);
  builder.block(materials.trim, -w, w, base, base + 0.02, -0.3, t, false);
  return builder;
}
