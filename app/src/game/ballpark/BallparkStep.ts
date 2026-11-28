import type * as THREE from 'three';

/** What the ballpark decided this frame. */
export interface BallparkStep {
  prompt: string;
  /** True when the ballpark used this frame's interact press. */
  used: boolean;
  /** Set while batting: where the player stands and where the camera looks. */
  stance: { spot: THREE.Vector3; heading: number; focus: THREE.Vector3 } | null;
}
