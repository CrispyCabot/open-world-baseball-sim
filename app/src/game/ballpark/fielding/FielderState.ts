import type { PlayerStats } from '@owbs/shared';
import type * as THREE from 'three';
import type { LeapState } from '../../onFoot/LeapState.js';
import type { ThrowIntent } from './ThrowIntent.js';

/**
 * One fielder in a play, in field space, timed on the play clock; y is above the ground only in the air of a dive
 * or a jump. Whether they have the ball is the ball's holder.
 */
export interface FielderState extends LeapState {
  id: string;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  heading: number;
  /** Metres round them a ball is caught in while standing; a first baseman's stretch reaches further. */
  reach: number;
  /** Strength sets throw speed and Speed sets running speed and how far a dive carries. */
  stats: Readonly<PlayerStats>;
  /** How fast a bot reads and runs down a batted ball against the standard defence, 1; a season player's Fielding sets it. */
  range: number;
  /** Play clock when a throw started, until the motion ends; the throw itself waits until the release. */
  throwAt: number | null;
  throwing: ThrowIntent | null;
}
