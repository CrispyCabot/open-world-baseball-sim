import * as THREE from 'three';
import { difficultyLevel } from '../difficulty.js';
import { BALL_RADIUS } from '../flight.js';

/** Each knob is [easiest, hardest]; a difficulty from 1 to 100 picks the point between them. */
type Knob = readonly [number, number];

export const GROUND_BALL_TUNING = {
  /** Metres across the fielder's line the widest grounder goes. */
  spread: [0.4, 9] as Knob,
  /** Exit speed of the softest and the hardest grounder of the cycle, in m/s. */
  softest: [31, 40] as Knob,
  hardest: [34, 48] as Knob,
};

export const FLY_BALL_TUNING = {
  /** Metres from the fielder's spot the furthest fly lands. */
  spread: [4, 16] as Knob,
  /** Launch angle in degrees: higher hangs longer. */
  launch: [44, 31] as Knob,
  /** Radius of the catch circle, eased geometrically from a big circle down to the ball itself. */
  circle: [4, BALL_RADIUS * 2] as Knob,
  /** Seconds after contact before the circle shows. */
  circleDelay: [0, 1.6] as Knob,
  /** Metres the base hits land or roll off the line to the fielder. */
  hitSpread: [3, 13] as Knob,
};

export function tune(knob: Knob, difficulty: number): number {
  return THREE.MathUtils.lerp(knob[0], knob[1], difficultyLevel(difficulty));
}

export function tuneGeometric(knob: Knob, difficulty: number): number {
  return knob[0] * Math.pow(knob[1] / knob[0], difficultyLevel(difficulty));
}
