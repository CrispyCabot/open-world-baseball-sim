import type * as THREE from 'three';

export type HitKind = 'homeRun' | 'fly' | 'line' | 'ground' | 'foul';

/** A batted ball worked out ahead of time: its path in field space and how the play ended. */
export interface HitResult {
  kind: HitKind;
  /** Positions every PATH_STEP seconds until the ball stops. */
  path: THREE.Vector3[];
  /** Index into path of the first bounce, or of the projected landing past the fence for a home run. */
  landing: number;
  /** Horizontal distance from home to the landing, in metres. */
  distance: number;
  /** Speed off the bat in metres per second. */
  exitSpeed: number;
  /** Launch angle in degrees above horizontal. */
  launch: number;
}
