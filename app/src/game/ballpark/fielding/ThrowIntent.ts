import type * as THREE from 'three';

/** A throw exactly as its thrower makes it: the field-space direction it leaves the hand in (unit length, elevation included) and how hard (0 to 1). */
export interface ThrowIntent {
  direction: THREE.Vector3;
  power: number;
}
