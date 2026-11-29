import type * as THREE from 'three';

/** A fixed camera: where it sits and the point it looks at, in world space. */
export interface CameraView {
  from: THREE.Vector3;
  at: THREE.Vector3;
  /** Vertical field of view in degrees while on this view; the game's own when left out. */
  fov?: number;
}
