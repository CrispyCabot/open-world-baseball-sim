import type * as THREE from 'three';

/** A city to photograph from above: everything to draw, and the box the picture has to hold. */
export interface OverviewScene {
  root: THREE.Object3D;
  bounds: THREE.Box3;
}
