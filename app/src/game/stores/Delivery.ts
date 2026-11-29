import type * as THREE from 'three';

/** A pizza on its way: where it goes, the route to follow and what it pays, which falls to nothing as time runs out. */
export interface Delivery {
  /** Where to stand at the customer's door. */
  door: THREE.Vector3;
  /** The street outside, where to stop the car. */
  curb: THREE.Vector2;
  route: THREE.Vector2[];
  metres: number;
  start: number;
  allowed: number;
  elapsed: number;
  /** Set when the navigation says the customer has been reached. */
  arrived: boolean;
  /** Seconds spent walking up to the door once there; null until arrived. */
  walking: number | null;
}
