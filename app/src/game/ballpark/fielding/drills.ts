import * as THREE from 'three';
import { CENTRE_FIELD, SHORTSTOP } from '../field.js';
import { flyBallTo, groundBall } from './battedBalls.js';
import type { FieldingDrill } from './FieldingDrill.js';
import { FLY_BALL_TUNING, GROUND_BALL_TUNING, tune, tuneGeometric } from './tuning.js';

/** Who is on base for attempt n, in a fixed cycle; its length differs from the hit lists so pairings keep changing. */
const BASE_STATES: number[][] = [[], [1], [1, 2], [2], [1, 3], [1, 2, 3], [3], [2, 3]];

export function runnersOn(attempt: number): number[] {
  return BASE_STATES[attempt % BASE_STATES.length] ?? [];
}

/** Across the shortstop's line (-1 toward second to 1 toward third, times the spread), how hard (0 to 1) and launch. */
const GROUNDERS: [number, number, number][] = [
  [0, 0.4, 0],
  [-0.35, 0.7, -2],
  [0.5, 0.2, 1],
  [-0.6, 0.9, -1],
  [0.25, 0.5, 2],
  [1, 1, 0],
  [-0.15, 0.3, 1],
  [-1, 0.8, 0],
  [0.75, 0.6, -1],
];

/**
 * The centre fielder's balls: flies landing off the spot (x toward left field, z deeper, times the spread), and
 * base hits through the infield, a line drive landing short or a grounder, off to one side (times the hit spread).
 */
type FlyDrillBall = { kind: 'fly'; x: number; z: number; launch: number } | { kind: 'line' | 'grounder'; side: number };

const FLIES: FlyDrillBall[] = [
  { kind: 'fly', x: 0, z: -0.5, launch: 0 },
  { kind: 'fly', x: 0.6, z: 0.35, launch: 2 },
  { kind: 'line', side: -0.7 },
  { kind: 'fly', x: -0.75, z: -0.15, launch: -2 },
  { kind: 'fly', x: 0.2, z: 0.75, launch: 1 },
  { kind: 'grounder', side: 0.5 },
  { kind: 'fly', x: -0.4, z: -0.85, launch: 3 },
  { kind: 'fly', x: 0.9, z: -0.25, launch: -1 },
  { kind: 'line', side: 0.9 },
  { kind: 'grounder', side: -0.6 },
];

const LINE_DRIVE_LAUNCH = 15;
/** Where the base hits are aimed, as a share of how deep centre field plays, so a bigger park plays the same. */
const LINE_DRIVE_REACH = 34 / 54;
const GROUNDER_REACH = 60 / 54;

function pick<T>(list: T[], n: number): T {
  const item = list[n % list.length];
  if (item === undefined) throw new Error('Empty drill list');
  return item;
}

export const GROUND_BALL_DRILL: FieldingDrill = {
  kind: 'groundBalls',
  ball: 'ground ball',
  position: 'shortstop',
  spot: SHORTSTOP,
  bots: ['firstBase', 'secondBase', 'thirdBase', 'catcher'],
  hit(n, start, difficulty) {
    const [across, hardness, launch] = pick(GROUNDERS, n);
    const offset = across * tune(GROUND_BALL_TUNING.spread, difficulty);
    const speed = THREE.MathUtils.lerp(tune(GROUND_BALL_TUNING.softest, difficulty), tune(GROUND_BALL_TUNING.hardest, difficulty), hardness);
    const line = new THREE.Vector3(SHORTSTOP.z, 0, -SHORTSTOP.x).normalize();
    return groundBall(start, SHORTSTOP.clone().addScaledVector(line, offset), speed, launch);
  },
  zone: () => null,
};

export const FLY_BALL_DRILL: FieldingDrill = {
  kind: 'flyBalls',
  ball: 'fly ball',
  position: 'centreField',
  spot: CENTRE_FIELD,
  bots: ['firstBase', 'secondBase', 'shortstop', 'thirdBase', 'catcher'],
  hit(n, start, difficulty) {
    const ball = pick(FLIES, n);
    if (ball.kind === 'fly') {
      const spread = tune(FLY_BALL_TUNING.spread, difficulty);
      const landing = CENTRE_FIELD.clone().add(new THREE.Vector3(ball.x * spread, 0, ball.z * spread));
      return flyBallTo(start, landing, tune(FLY_BALL_TUNING.launch, difficulty) + ball.launch);
    }
    const side = ball.side * tune(FLY_BALL_TUNING.hitSpread, difficulty);
    const depth = CENTRE_FIELD.z;
    if (ball.kind === 'line') return flyBallTo(start, new THREE.Vector3(side, 0, LINE_DRIVE_REACH * depth + Math.abs(ball.side) * 2), LINE_DRIVE_LAUNCH);
    return groundBall(start, new THREE.Vector3(side * 1.2, 0, GROUNDER_REACH * depth), 44, 2);
  },
  zone(n, difficulty) {
    if (pick(FLIES, n).kind !== 'fly') return null;
    return { radius: tuneGeometric(FLY_BALL_TUNING.circle, difficulty), delay: tune(FLY_BALL_TUNING.circleDelay, difficulty) };
  },
};
