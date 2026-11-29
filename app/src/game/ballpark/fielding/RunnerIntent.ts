import type * as THREE from 'three';

/** Where whoever drives a runner wants them to go, in metres round the bases from home; a free runner gives where they are instead. */
export interface RunnerIntent {
  goal: number;
  at?: THREE.Vector3;
}
