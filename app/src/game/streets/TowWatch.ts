import type * as THREE from 'three';
import type { Vehicle } from '../vehicles/Vehicle.js';

/** Where the player is and what they see, so tow trucks keep clear of them and move out of sight when stuck. */
export interface TowWatch {
  x: number;
  z: number;
  onFoot: boolean;
  driving: Vehicle | null;
  camera: THREE.Camera;
}
