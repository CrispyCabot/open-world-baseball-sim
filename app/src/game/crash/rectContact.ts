import type { Rect } from '../vehicles/Rect.js';
import type { Contact } from './Contact.js';

const corners = new Float64Array(8);
const TOLERANCE = 0.06;

function radius(rect: Rect, nx: number, nz: number): number {
  const fx = Math.sin(rect.heading);
  const fz = Math.cos(rect.heading);
  return rect.hx * Math.abs(fz * nx - fx * nz) + rect.hz * Math.abs(fx * nx + fz * nz);
}

function fillCorners(rect: Rect) {
  const fx = Math.sin(rect.heading);
  const fz = Math.cos(rect.heading);
  let n = 0;
  for (const along of [-1, 1]) {
    for (const across of [-1, 1]) {
      corners[n++] = rect.x + fx * rect.hz * along + fz * rect.hx * across;
      corners[n++] = rect.z + fz * rect.hz * along - fx * rect.hx * across;
    }
  }
}

function interval(rect: Rect, ax: number, az: number, out: Float64Array) {
  const center = rect.x * ax + rect.z * az;
  const reach = radius(rect, ax, az);
  out[0] = center - reach;
  out[1] = center + reach;
}

const spanA = new Float64Array(2);
const spanB = new Float64Array(2);

/** Separating-axis test that also finds the shallowest way out and a point where the two meet. */
export function rectContact(a: Rect, b: Rect, out: Contact): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  let depth = Infinity;
  let nx = 0;
  let nz = 0;
  let fromA = true;
  for (let k = 0; k < 4; k++) {
    const rect = k < 2 ? a : b;
    const fx = Math.sin(rect.heading);
    const fz = Math.cos(rect.heading);
    const ax = k % 2 === 0 ? fx : fz;
    const az = k % 2 === 0 ? fz : -fx;
    const gap = dx * ax + dz * az;
    const overlap = radius(a, ax, az) + radius(b, ax, az) - Math.abs(gap);
    if (overlap <= 0) return false;
    if (overlap < depth) {
      depth = overlap;
      const sign = gap < 0 ? -1 : 1;
      nx = ax * sign;
      nz = az * sign;
      fromA = k < 2;
    }
  }

  const incident = fromA ? b : a;
  const reference = fromA ? a : b;
  const toward = fromA ? -1 : 1;
  fillCorners(incident);
  let best = -Infinity;
  for (let n = 0; n < 4; n++) best = Math.max(best, toward * ((corners[n * 2] ?? 0) * nx + (corners[n * 2 + 1] ?? 0) * nz));
  let count = 0;
  let sx = 0;
  let sz = 0;
  for (let n = 0; n < 4; n++) {
    const cx = corners[n * 2] ?? 0;
    const cz = corners[n * 2 + 1] ?? 0;
    if (toward * (cx * nx + cz * nz) < best - TOLERANCE) continue;
    sx += cx;
    sz += cz;
    count++;
  }
  sx /= count;
  sz /= count;
  if (count > 1) {
    const tx = -nz;
    const tz = nx;
    interval(incident, tx, tz, spanA);
    interval(reference, tx, tz, spanB);
    const mid = (Math.max(spanA[0] ?? 0, spanB[0] ?? 0) + Math.min(spanA[1] ?? 0, spanB[1] ?? 0)) / 2;
    const shift = mid - (sx * tx + sz * tz);
    sx += tx * shift;
    sz += tz * shift;
  }
  const half = (depth / 2) * -toward;
  out.nx = nx;
  out.nz = nz;
  out.depth = depth;
  out.px = sx + nx * half;
  out.pz = sz + nz * half;
  return true;
}
