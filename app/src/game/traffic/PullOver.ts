import * as THREE from 'three';
import { LANE_OFFSET, PARKING_OFFSET } from '../layout.js';

export const PULL_OVER = PARKING_OFFSET - LANE_OFFSET;

/** A straight pull from the lane into a curb spot, eased sideways and slowing to a stop at the end. */
export class PullOver {
  travelled = 0;
  readonly right: THREE.Vector3;
  private readonly heading: number;

  constructor(
    readonly start: THREE.Vector3,
    readonly direction: THREE.Vector3,
    readonly length: number,
  ) {
    this.right = new THREE.Vector3(-direction.z, 0, direction.x);
    this.heading = Math.atan2(direction.x, direction.z);
  }

  get left(): number {
    return this.length - this.travelled;
  }

  /** Whether a curb spot ahead of another car lies where this pull ends. */
  claims(x: number, z: number, reach: number): boolean {
    const ex = this.start.x + this.direction.x * this.length + this.right.x * PULL_OVER;
    const ez = this.start.z + this.direction.z * this.length + this.right.z * PULL_OVER;
    return Math.hypot(x - ex, z - ez) < reach;
  }

  /** Writes the car's point once it has travelled this far into target and returns its heading. */
  at(travelled: number, target: THREE.Vector3): number {
    const u = THREE.MathUtils.clamp(travelled / this.length, 0, 1);
    const shift = PULL_OVER * u * u * (3 - 2 * u);
    target.copy(this.start).addScaledVector(this.direction, THREE.MathUtils.clamp(travelled, 0, this.length)).addScaledVector(this.right, shift);
    return this.heading - Math.atan((PULL_OVER * 6 * u * (1 - u)) / this.length);
  }
}
