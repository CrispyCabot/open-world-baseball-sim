import type * as THREE from 'three';
import type { ColliderGrid } from '../ColliderGrid.js';

const EYE = 1.4;
const found: THREE.Box3[] = [];

/** True when nothing solid at eye height stands between two ground points: walls and buildings block, curbs and cars do not. */
export function clearLine(grid: ColliderGrid, ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  found.length = 0;
  grid.query(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), found);
  for (const box of found) {
    if (box.max.y < EYE || box.min.y > EYE) continue;
    let near = 0;
    let far = 1;
    for (const [start, step, min, max] of [
      [ax, dx, box.min.x, box.max.x],
      [az, dz, box.min.z, box.max.z],
    ] as const) {
      if (Math.abs(step) < 1e-9) {
        if (start < min || start > max) {
          near = 2;
          break;
        }
        continue;
      }
      const t0 = (min - start) / step;
      const t1 = (max - start) / step;
      near = Math.max(near, Math.min(t0, t1));
      far = Math.min(far, Math.max(t0, t1));
    }
    if (near <= far && near < 0.98 && far > 0.02) return false;
  }
  return true;
}
