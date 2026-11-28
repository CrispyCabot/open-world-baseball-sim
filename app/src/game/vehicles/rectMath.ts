import type * as THREE from 'three';
import type { Rect } from './Rect.js';

function radius(rect: Rect, nx: number, nz: number): number {
  const fx = Math.sin(rect.heading);
  const fz = Math.cos(rect.heading);
  return rect.hx * Math.abs(fz * nx - fx * nz) + rect.hz * Math.abs(fx * nx + fz * nz);
}

function separated(a: Rect, b: Rect, nx: number, nz: number): boolean {
  const gap = Math.abs((b.x - a.x) * nx + (b.z - a.z) * nz);
  return gap > radius(a, nx, nz) + radius(b, nx, nz);
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  for (const rect of [a, b]) {
    const fx = Math.sin(rect.heading);
    const fz = Math.cos(rect.heading);
    if (separated(a, b, fx, fz) || separated(a, b, fz, -fx)) return false;
  }
  return true;
}

export function boxRect(box: THREE.Box3): Rect {
  return {
    x: (box.min.x + box.max.x) / 2,
    z: (box.min.z + box.max.z) / 2,
    hx: (box.max.x - box.min.x) / 2,
    hz: (box.max.z - box.min.z) / 2,
    heading: 0,
  };
}

/** Distance from a point to the rectangle's edge, 0 inside. */
export function distanceToRect(rect: Rect, x: number, z: number): number {
  const fx = Math.sin(rect.heading);
  const fz = Math.cos(rect.heading);
  const dx = x - rect.x;
  const dz = z - rect.z;
  const along = Math.max(0, Math.abs(dx * fx + dz * fz) - rect.hz);
  const across = Math.max(0, Math.abs(dx * fz - dz * fx) - rect.hx);
  return Math.hypot(along, across);
}
