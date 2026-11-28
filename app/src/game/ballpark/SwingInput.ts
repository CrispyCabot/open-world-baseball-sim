import type * as THREE from 'three';
import type { BatShape } from './BatShape.js';

/** Everything that decides a batted ball: where the ball and the bat were, the bat's size, the timing and the power. */
export interface SwingInput {
  /** The pitch's centre and velocity as it reaches the contact plane, in field space. */
  ball: THREE.Vector3;
  velocity: THREE.Vector3;
  /** Where the barrel's sweet spot was aimed on the contact plane: x across the plate and height. */
  aim: THREE.Vector2;
  /** Seconds the bat came through square after the ball reached the plane; negative is early. */
  timing: number;
  /** 0..1 swing load. */
  power: number;
  /** The batter's Strength stat; the default when left out. */
  strength?: number;
  bat: BatShape;
}
