import * as THREE from 'three';
import { BASE_PATH, BASE_SIZE } from '../field.js';

export const BASE_CORNER = BASE_PATH * Math.SQRT1_2;
export const BASES_ROUND = 4 * BASE_PATH;
/** How close a fielder with the ball has to be to a bag to force a runner there; covers a first baseman's stretch. */
export const BAG_REACH = 1.9;

/** Base n on the ground in field space: 0 home, 1 first (on the -X side), 2 second, 3 third, 4 home again. */
export function basePoint(n: number, into = new THREE.Vector3()): THREE.Vector3 {
  switch (((n % 4) + 4) % 4) {
    case 1:
      return into.set(-BASE_CORNER, 0, BASE_CORNER);
    case 2:
      return into.set(0, 0, 2 * BASE_CORNER);
    case 3:
      return into.set(BASE_CORNER, 0, BASE_CORNER);
    default:
      return into.set(0, 0, 0);
  }
}

const from = new THREE.Vector3();
const to = new THREE.Vector3();

/** Where a runner is after going `along` metres round the bases from home. */
export function alongBases(along: number, into = new THREE.Vector3()): THREE.Vector3 {
  const s = THREE.MathUtils.clamp(along, 0, BASES_ROUND);
  const leg = Math.min(3, Math.floor(s / BASE_PATH));
  basePoint(leg, from);
  basePoint(leg + 1, to);
  return into.lerpVectors(from, to, (s - leg * BASE_PATH) / BASE_PATH);
}

/** The first bag as drawn (it sits wholly in fair territory), and where the first baseman sets up on its infield corner. */
export const FIRST_BAG = basePoint(1).add(new THREE.Vector3((BASE_SIZE / 2) * Math.SQRT2, 0, 0));
export const FIRST_BASEMAN = FIRST_BAG.clone().add(new THREE.Vector3(0.45, 0, 0.45));

/** The bag a force is made at: first as drawn, the others at their corners. */
export function bagPoint(n: number, into = new THREE.Vector3()): THREE.Vector3 {
  return n === 1 ? into.copy(FIRST_BAG) : basePoint(n, into);
}
