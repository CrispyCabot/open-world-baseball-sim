import type * as THREE from 'three';

/** The ball just off the bat. */
export interface BattedBall {
  velocity: THREE.Vector3;
  /** Spin in rad/s about this axis (right-hand rule). */
  spin: THREE.Vector3;
}
