import type * as THREE from 'three';
import type { CameraView } from '../CameraView.js';

/** What the ballpark decided this frame. */
export interface BallparkStep {
  prompt: string;
  /** True when the ballpark used this frame's interact press. */
  used: boolean;
  /** Set while batting: where the player stands, the orbit's focus, and the fixed view behind the zone. */
  stance: { spot: THREE.Vector3; heading: number; focus: THREE.Vector3; view: CameraView } | null;
  /** Set while fielding practice moves the player's body, in world space. */
  body: { position: THREE.Vector3; velocity: THREE.Vector3; heading: number } | null;
  /** A fixed camera to ease onto, such as the throw's view toward first. */
  view: CameraView | null;
  /** Turns the orbit camera to this yaw this frame. */
  cameraYaw: number | null;
  /** A one-off move of the player, in world space, after which they walk freely, as to the dugout when their team bats. */
  teleport: { spot: THREE.Vector3; heading: number } | null;
}
