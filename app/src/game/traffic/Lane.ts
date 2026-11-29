import * as THREE from 'three';

/** A closed loop of lane points measured by distance round it, so a car's place on it is one number. */
export class Lane {
  readonly total: number;
  private readonly starts: number[];

  constructor(readonly points: readonly THREE.Vector3[]) {
    let sum = 0;
    this.starts = points.map((point, index) => {
      const start = sum;
      sum += point.distanceTo(points[(index + 1) % points.length] ?? point);
      return start;
    });
    this.total = sum;
  }

  wrap(s: number): number {
    return ((s % this.total) + this.total) % this.total;
  }

  /** Writes the point s along the loop into out and returns the index of the segment it lies on. */
  at(s: number, out: THREE.Vector3): number {
    const along = this.wrap(s);
    let segment = this.points.length - 1;
    for (let k = 1; k < this.points.length; k++) {
      if ((this.starts[k] ?? Infinity) > along) {
        segment = k - 1;
        break;
      }
    }
    const a = this.points[segment];
    const b = this.points[(segment + 1) % this.points.length];
    if (!a || !b) return 0;
    const length = a.distanceTo(b);
    out.lerpVectors(a, b, length > 0 ? (along - (this.starts[segment] ?? 0)) / length : 0);
    return segment;
  }

  /** Metres from s to the corner that ends its segment. */
  toCorner(s: number): number {
    const along = this.wrap(s);
    for (let k = 1; k < this.points.length; k++) {
      const start = this.starts[k] ?? Infinity;
      if (start > along) return start - along;
    }
    return this.total - along;
  }

  direction(segment: number, out: THREE.Vector3): THREE.Vector3 {
    const a = this.points[segment];
    const b = this.points[(segment + 1) % this.points.length];
    if (!a || !b) return out.set(0, 0, 1);
    return out.subVectors(b, a).normalize();
  }

  /** The distance round the loop of the nearest point within reach on a segment running the way (fx, fz) faces, or -1. */
  project(x: number, z: number, fx: number, fz: number, reach: number): number {
    let best = reach;
    let found = -1;
    for (let k = 0; k < this.points.length; k++) {
      const a = this.points[k];
      const b = this.points[(k + 1) % this.points.length];
      if (!a || !b) continue;
      const length = a.distanceTo(b);
      const dx = (b.x - a.x) / length;
      const dz = (b.z - a.z) / length;
      if (fx * dx + fz * dz < 0.75) continue;
      const t = THREE.MathUtils.clamp((x - a.x) * dx + (z - a.z) * dz, 0, length - 0.5);
      const distance = Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
      if (distance < best) {
        best = distance;
        found = (this.starts[k] ?? 0) + t;
      }
    }
    return found;
  }
}
