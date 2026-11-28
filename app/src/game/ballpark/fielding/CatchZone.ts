import type * as THREE from 'three';

/** A circle on the ground round where a fly lands: any fielder whose body touches it as the ball comes down has caught it. */
export interface CatchZone {
  centre: THREE.Vector3;
  radius: number;
}
