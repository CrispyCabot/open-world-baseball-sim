import type * as THREE from 'three';

/** The city materials an enterable building's outside is made of, so it matches the box it replaces. */
export interface ShellMaterials {
  facade: THREE.Material;
  roof: THREE.Material;
  trim: THREE.Material;
}
