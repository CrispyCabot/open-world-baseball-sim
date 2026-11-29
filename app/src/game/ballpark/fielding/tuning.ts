import * as THREE from 'three';
import { difficultyLevel } from '../difficulty.js';
import { BALL_RADIUS } from '../flight.js';

/** Each knob is [easiest, hardest]; a difficulty from 1 to 100 picks the point between them. */
type Knob = readonly [number, number];

export const GROUND_BALL_TUNING = {
  /** Metres across the fielder's line the widest grounder goes on a regulation infield, scaled with the one in use. */
  spread: [0.4, 9] as Knob,
  /** Exit speed of the softest and the hardest grounder of the cycle, in m/s. */
  softest: [31, 40] as Knob,
  hardest: [34, 48] as Knob,
  /** Share of attempts that are a line drive to catch on the fly, with a dive to the side or a jump over the head. */
  lineDrives: [0.12, 0.34] as Knob,
  /** Exit speed of the line drives, in m/s. */
  lineDriveSpeed: [33, 44] as Knob,
  /** Metres to the side of the fielder's spot a line drive to dive for passes. */
  diveReach: [2, 3.4] as Knob,
  /** Metres above the fielder's spot a line drive to jump for passes: higher needs the jump timed nearer its peak. */
  overHead: [3, 3.9] as Knob,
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
  hitSpread: [6, 14] as Knob,
  /** Metres round the body a zoned fly is also caught in on its way down, so standing a little in front of the landing catches it at the chest. */
  bodyReach: [0.9, 0.5] as Knob,
  /** Share of attempts that carry just over the wall, to rob with a jump at the wall. */
  robberies: [0.1, 0.3] as Knob,
  /** Where the ball to rob crosses the wall, from just over a standing glove (0) to the peak of a jump there (1): higher needs the jump timed nearer its peak. */
  overWall: [0.25, 0.75] as Knob,
  /** Metres along the wall from straight back the ball to rob goes over. */
  wallSpread: [2, 10] as Knob,
  /** Launch angle in degrees of the ball to rob, raised when the fielder would need longer to get to the wall. */
  wallLaunch: [38, 30] as Knob,
};

export function tune(knob: Knob, difficulty: number): number {
  return THREE.MathUtils.lerp(knob[0], knob[1], difficultyLevel(difficulty));
}

export function tuneGeometric(knob: Knob, difficulty: number): number {
  return knob[0] * Math.pow(knob[1] / knob[0], difficultyLevel(difficulty));
}
