import type * as THREE from 'three';
import type { ThrowIntent } from './ThrowIntent.js';

/** One fielder in a play, in field space on the ground. Whether they have the ball is the ball's holder. */
export interface FielderState {
  id: string;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  heading: number;
  /** Play clock when a dive started, until the fielder is back up. */
  diveAt: number | null;
  /** Ground direction (x, z) of the dive. */
  diveDirection: THREE.Vector2;
  /** Play clock when a throw started, until the motion ends; the throw itself waits until the release. */
  throwAt: number | null;
  throwing: ThrowIntent | null;
  /** Play clock from which the fielder can move and act again. */
  readyAt: number;
}
