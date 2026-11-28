import type * as THREE from 'three';
import type { PitchKind } from './PitchSpec.js';

/** What the pitcher means to throw: the kind of pitch and where it should cross the plate. */
export interface PitchPlan {
  kind: PitchKind;
  /** Fastball speed for this pitch in metres per second. */
  fastball: number;
  /** x across the plate and height, on the contact plane. */
  target: THREE.Vector2;
}
