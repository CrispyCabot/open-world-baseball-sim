import type * as THREE from 'three';
import type { Vehicle } from '../vehicles/Vehicle.js';

/** What the stores and buildings ask of the game this frame. */
export interface DowntownStep {
  prompt: string;
  /** True when the interact press was spent here. */
  used: boolean;
  /** Get out of the vehicle being driven, for a pizza delivery. */
  exit: boolean;
  /** Walk the player here on their own, up to a customer's door. */
  walkTo: THREE.Vector3 | null;
  /** Put the player behind the wheel of this vehicle, a car just bought. */
  enter: Vehicle | null;
  /** Move the player here, out of an elevator. */
  teleport: { spot: THREE.Vector3; heading: number } | null;
}
