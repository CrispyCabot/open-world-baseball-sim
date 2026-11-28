import type * as THREE from 'three';
import type { Area } from '../../Area.js';

/** The executive offices' ground floor room in field space, and where its ceiling light hangs. */
export interface OfficeRoom {
  floor: Area;
  light: THREE.Vector3;
}
