import type * as THREE from 'three';
import type { Vehicle } from '../vehicles/Vehicle.js';

/** One tow truck's drive: through the city, or in to a wreck and off the map with it. */
export interface TowJob {
  truck: Vehicle;
  path: THREE.Vector2[];
  /** The waypoint the truck stops at to hook its wreck, or -1 for a truck only passing through. */
  stop: number;
  next: number;
  speed: number;
  waited: number;
  target: Vehicle | null;
  /** Seconds into hooking up, or -1 when not hooking. */
  hooking: number;
  payload: Vehicle | null;
  from: { x: number; z: number; heading: number };
  cable: THREE.Line;
}
