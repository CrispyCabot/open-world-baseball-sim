import * as THREE from 'three';
import { CENTRE_FIELD, SHORTSTOP } from '../field.js';
import { flyBallTo, groundBall } from './battedBalls.js';
import type { FieldingDrill } from './FieldingDrill.js';

/** Who is on base for attempt n, in a fixed cycle; its length differs from the hit lists so pairings keep changing. */
const BASE_STATES: number[][] = [[], [1], [1, 2], [2], [1, 3], [1, 2, 3], [3], [2, 3]];

export function runnersOn(attempt: number): number[] {
  return BASE_STATES[attempt % BASE_STATES.length] ?? [];
}

/** Offsets in metres across the line from home to the shortstop (positive toward third), with exit speed and launch. */
const GROUNDERS: [number, number, number][] = [
  [0, 37, 0],
  [-3, 39, -2],
  [4, 36, 1],
  [-4, 40, -1],
  [2.5, 38, 2],
  [6.5, 41, 0],
  [-1.5, 37, 1],
];

/** Landing offsets from the centre fielder's spot (x toward left field, z deeper) and launch angles. */
const FLIES: [number, number, number][] = [
  [0, -6, 36],
  [9, 5, 38],
  [-11, -2, 34],
  [3, 11, 40],
  [-6, -13, 42],
  [14, -4, 36],
  [-12, 9, 38],
];

function pick<T>(list: T[], n: number): T {
  const item = list[n % list.length];
  if (item === undefined) throw new Error('Empty drill list');
  return item;
}

export const GROUND_BALL_DRILL: FieldingDrill = {
  kind: 'groundBalls',
  ball: 'ground ball',
  spot: SHORTSTOP,
  position: 'shortstop',
  hit(n, start) {
    const [offset, speed, launch] = pick(GROUNDERS, n);
    const across = new THREE.Vector3(SHORTSTOP.z, 0, -SHORTSTOP.x).normalize();
    return groundBall(start, SHORTSTOP.clone().addScaledVector(across, offset), speed, launch);
  },
};

export const FLY_BALL_DRILL: FieldingDrill = {
  kind: 'flyBalls',
  ball: 'fly ball',
  spot: CENTRE_FIELD,
  position: 'centreField',
  hit(n, start) {
    const [dx, dz, launch] = pick(FLIES, n);
    return flyBallTo(start, CENTRE_FIELD.clone().add(new THREE.Vector3(dx, 0, dz)), launch);
  },
};
