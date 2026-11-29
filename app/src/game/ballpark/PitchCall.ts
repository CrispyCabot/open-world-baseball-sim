import type * as THREE from 'three';

/** The umpire's call on a pitch and where it came closest to the zone. */
export interface PitchCall {
  strike: boolean;
  /** The ball's center where it came nearest the zone, or null if it never reached the plate. */
  at: THREE.Vector3 | null;
}
