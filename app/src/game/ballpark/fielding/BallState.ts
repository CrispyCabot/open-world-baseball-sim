import type * as THREE from 'three';

export type BallKind = 'pitch' | 'batted' | 'thrown';

/** The ball in a play, in field space. While nobody holds it, it follows a path worked out ahead of time. */
export interface BallState {
  /** The fielder holding it, by id. */
  holder: string | null;
  /** What put it on its path; null before the pitch. */
  kind: BallKind | null;
  path: THREE.Vector3[];
  /** Seconds between path samples. */
  step: number;
  /** Play clock at path[0]. */
  startAt: number;
  /** Index in path of the first bounce. */
  landing: number;
  position: THREE.Vector3;
  previous: THREE.Vector3;
  /** Who threw it, so they cannot catch their own throw. */
  thrower: string | null;
}
