import type * as THREE from 'three';

/** A throw: the field-space point on the ground it is aimed over, and how hard it is thrown (0 to 1). */
export interface ThrowIntent {
  target: THREE.Vector3;
  power: number;
}
