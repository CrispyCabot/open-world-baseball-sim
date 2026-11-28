import type * as THREE from 'three';
import type { CameraView } from '../CameraView.js';

/** What the ballpark decided this frame. */
export interface BallparkStep {
  prompt: string;
  /** True when the ballpark used this frame's interact press. */
  used: boolean;
  /** Set while batting: where the player stands, the orbit's focus, and the fixed view behind the zone. */
  stance: { spot: THREE.Vector3; heading: number; focus: THREE.Vector3; view: CameraView } | null;
}
