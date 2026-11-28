import type * as THREE from 'three';

/** A repeatable value in -1..1 from a position, so vertices that share a corner always move together. */
function hash(x: number, y: number, z: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return (h - Math.floor(h)) * 2 - 1;
}

/** Pushes the vertices within radius of (px, py, pz) along the ground direction (dx, dz), most at the centre,
 * with a little jitter so the panel buckles, and none further than limit along (dx, dz). */
export function crumple(
  geometry: THREE.BufferGeometry,
  px: number,
  py: number,
  pz: number,
  dx: number,
  dz: number,
  depth: number,
  radius: number,
  limit: number,
): boolean {
  const position = geometry.getAttribute('position');
  const array = position.array as Float32Array;
  const r2 = radius * radius;
  let moved = false;
  for (let i = 0; i < array.length; i += 3) {
    const x = array[i] ?? 0;
    const y = array[i + 1] ?? 0;
    const z = array[i + 2] ?? 0;
    const ex = x - px;
    const ey = (y - py) * 0.8;
    const ez = z - pz;
    const d2 = ex * ex + ey * ey + ez * ez;
    if (d2 >= r2) continue;
    const t = 1 - Math.sqrt(d2) / radius;
    const fall = t * t * (3 - 2 * t);
    const noise = hash(x, y, z);
    let push = depth * fall * (0.7 + 0.3 * noise);
    const along = x * dx + z * dz;
    if (along + push > limit) push = Math.max(0, limit - along);
    if (push <= 0) continue;
    array[i] = x + (dx - dz * 0.25 * noise) * push;
    array[i + 1] = y - push * 0.18 * fall + noise * push * 0.12;
    array[i + 2] = z + (dz + dx * 0.25 * noise) * push;
    moved = true;
  }
  if (moved) {
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return moved;
}
