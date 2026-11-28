import type * as THREE from 'three';
import type { PitchCall } from './PitchCall.js';
import type { PitchKind } from './PitchSpec.js';

/** One thrown pitch, worked out from release to the backstop. */
export interface Pitch {
  kind: PitchKind;
  /** Release speed in metres per second. */
  speed: number;
  /** Positions every PITCH_STEP seconds from release. */
  path: THREE.Vector3[];
  /** Seconds from release until the ball reaches the contact plane, or Infinity if it never does. */
  crossAt: number;
  call: PitchCall;
  /** True when it bounced before reaching the plate. */
  inDirt: boolean;
  /** Where to show the pitch on the contact plane, so the marker agrees with the call. */
  marker: THREE.Vector3;
}
