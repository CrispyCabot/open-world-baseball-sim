import type * as THREE from 'three';
import type { BattedBall } from '../BattedBall.js';
import type { PlayState } from './PlayState.js';

/** Decides what the batter does with a pitch as it reaches the contact plane: a batted ball, or null to take it. */
export interface BatterController {
  swing(play: PlayState, ball: THREE.Vector3, velocity: THREE.Vector3): BattedBall | null;
}
