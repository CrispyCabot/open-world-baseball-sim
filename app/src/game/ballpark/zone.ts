import * as THREE from 'three';
import { BALL_RADIUS } from './flight.js';
import type { PitchCall } from './PitchCall.js';

const PLATE_HALF = 0.216;
const PLATE_DEPTH = 0.432;
export const ZONE = { left: -PLATE_HALF, right: PLATE_HALF, bottom: 0.48, top: 1.08 };

/** Home plate seen from above as (x, z) corners, back tip first. */
const PLATE: readonly (readonly [number, number])[] = [
  [0, 0],
  [PLATE_HALF, PLATE_HALF],
  [PLATE_HALF, PLATE_DEPTH],
  [-PLATE_HALF, PLATE_DEPTH],
  [-PLATE_HALF, PLATE_HALF],
];

function segmentDistance(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const t = THREE.MathUtils.clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function plateDistance(x: number, z: number): number {
  let inside = true;
  let nearest = Infinity;
  PLATE.forEach(([ax, az], index) => {
    const [bx, bz] = PLATE[(index + 1) % PLATE.length] ?? PLATE[0] ?? [0, 0];
    if ((bx - ax) * (z - az) - (bz - az) * (x - ax) < 0) inside = false;
    nearest = Math.min(nearest, segmentDistance(x, z, ax, az, bx, bz));
  });
  return inside ? 0 : nearest;
}

/** Distance from a point to the strike zone: the plate's pentagon raised from the zone's bottom to its top. */
export function zoneDistance(point: THREE.Vector3): number {
  const below = Math.max(0, ZONE.bottom - point.y, point.y - ZONE.top);
  return Math.hypot(plateDistance(point.x, point.z), below);
}

/** Distance from (x, height) to the zone as the batter sees it: a rectangle over the plate. */
export function faceDistance(x: number, y: number): number {
  return Math.hypot(Math.max(0, ZONE.left - x, x - ZONE.right), Math.max(0, ZONE.bottom - y, y - ZONE.top));
}

const scratch = new THREE.Vector3();

/**
 * The nearest the ball's center comes to the zone over the straight segments of its path. Distance from a
 * moving point to a convex shape is convex along each segment, so a ternary search finds it exactly.
 */
export function callPitch(path: readonly THREE.Vector3[]): PitchCall {
  let best = Infinity;
  let at: THREE.Vector3 | null = null;
  for (let n = 0; n < path.length - 1; n++) {
    const a = path[n];
    const b = path[n + 1];
    if (!a || !b) continue;
    if (Math.max(a.z, b.z) < -BALL_RADIUS || Math.min(a.z, b.z) > PLATE_DEPTH + BALL_RADIUS) continue;
    let lo = 0;
    let hi = 1;
    for (let step = 0; step < 60; step++) {
      const m1 = lo + (hi - lo) / 3;
      const m2 = hi - (hi - lo) / 3;
      if (zoneDistance(scratch.lerpVectors(a, b, m1)) <= zoneDistance(scratch.lerpVectors(a, b, m2))) hi = m2;
      else lo = m1;
    }
    const point = new THREE.Vector3().lerpVectors(a, b, (lo + hi) / 2);
    const distance = zoneDistance(point);
    if (distance < best) {
      best = distance;
      at = point;
    }
  }
  return { strike: best <= BALL_RADIUS, at };
}
