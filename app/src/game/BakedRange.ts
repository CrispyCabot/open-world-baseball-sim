import type * as THREE from 'three';

/** The vertices one tagged source mesh became inside a baked mesh. */
export interface BakedRange {
  mesh: THREE.Mesh;
  start: number;
  count: number;
}
