import type { PlayerStats } from '@owbs/shared';
import type * as THREE from 'three';
import type { ThrowIntent } from './ThrowIntent.js';

/** One fielder in a play, in field space; y is above the ground only in the air of a dive or a jump. Whether they have the ball is the ball's holder. */
export interface FielderState {
  id: string;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  heading: number;
  /** Metres round them a ball is caught in while standing; a first baseman's stretch reaches further. */
  reach: number;
  /** Strength sets throw speed and Speed sets running speed. */
  stats: Readonly<PlayerStats>;
  /** Play clock when a dive started, until the fielder is back up. */
  diveAt: number | null;
  /** Ground direction (x, z) and speed of the dive. */
  diveDirection: THREE.Vector2;
  diveSpeed: number;
  /** Play clock when a jump left the ground, until it lands. */
  jumpAt: number | null;
  /** Upward speed at take-off; a foot planted on the outfield wall springs higher. */
  jumpLift: number;
  /** Play clock when a throw started, until the motion ends; the throw itself waits until the release. */
  throwAt: number | null;
  throwing: ThrowIntent | null;
  /** Play clock from which the fielder can move and act again. */
  readyAt: number;
}
