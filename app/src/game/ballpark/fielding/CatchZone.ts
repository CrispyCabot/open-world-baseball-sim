import type * as THREE from 'three';

/** A circle on the ground round where a fly lands: any fielder whose body touches it as the ball comes down has caught it. */
export interface CatchZone {
  center: THREE.Vector3;
  radius: number;
  /** Metres round a standing or jumping fielder's body the ball is also caught in on its way down, before it lands. */
  reach: number;
  /** Seconds after contact before the circle is drawn. */
  delay: number;
}
