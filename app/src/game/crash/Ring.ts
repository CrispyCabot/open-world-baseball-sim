import type * as THREE from 'three';

/** A flat shockwave ring spreading out along the ground from an explosion. */
export interface Ring {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  age: number;
  radius: number;
}
