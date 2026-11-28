import type * as THREE from 'three';

/** What the lights build hands back so they can be switched without a rebuild. */
export interface LightRig {
  lamp: THREE.MeshStandardMaterial;
  halos: THREE.Sprite[];
  indicator: THREE.MeshStandardMaterial;
  /** The lamp banks in field space, each with the point on the field it aims at. */
  banks: { at: THREE.Vector3; aim: THREE.Vector3 }[];
}
