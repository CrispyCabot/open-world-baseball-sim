import * as THREE from 'three';
import { BASE_PATH, BASE_SIZE } from '../field.js';
import type { RunnerState } from './RunnerState.js';

/** How close a fielder with the ball has to be to a bag to force a runner there; covers a first baseman's stretch. */
export const BAG_REACH = 1.9;
/** A free runner whose body comes this close to a bag's center has touched it: half the bag's width plus a stride's foot. */
export const TOUCH_REACH = BASE_SIZE / 2 + 0.35;
const PLATE_DEPTH = 0.22;

/** All the way round the bases of the infield in use. */
export function basesRound(): number {
  return 4 * BASE_PATH;
}

/** Base n on the ground in field space: 0 home, 1 first (on the -X side), 2 second, 3 third, 4 home again. */
export function basePoint(n: number, into = new THREE.Vector3()): THREE.Vector3 {
  const corner = BASE_PATH * Math.SQRT1_2;
  switch (((n % 4) + 4) % 4) {
    case 1:
      return into.set(-corner, 0, corner);
    case 2:
      return into.set(0, 0, 2 * corner);
    case 3:
      return into.set(corner, 0, corner);
    default:
      return into.set(0, 0, 0);
  }
}

const from = new THREE.Vector3();
const to = new THREE.Vector3();

/** Where a runner is after going `along` metres round the bases from home. */
export function alongBases(along: number, into = new THREE.Vector3()): THREE.Vector3 {
  const s = THREE.MathUtils.clamp(along, 0, basesRound());
  const leg = Math.min(3, Math.floor(s / BASE_PATH));
  basePoint(leg, from);
  basePoint(leg + 1, to);
  return into.lerpVectors(from, to, (s - leg * BASE_PATH) / BASE_PATH);
}

/** The first bag as drawn (it sits wholly in fair territory). */
export function firstBag(into = new THREE.Vector3()): THREE.Vector3 {
  return basePoint(1, into).add(new THREE.Vector3((BASE_SIZE / 2) * Math.SQRT2, 0, 0));
}

/** Where the first baseman sets up, on the first bag's infield corner. */
export function firstBaseman(into = new THREE.Vector3()): THREE.Vector3 {
  return firstBag(into).add(new THREE.Vector3(0.45, 0, 0.45));
}

/** The bag a force is made at: first as drawn, the others at their corners. */
export function bagPoint(n: number, into = new THREE.Vector3()): THREE.Vector3 {
  return n === 1 ? firstBag(into) : basePoint(n, into);
}

/** The middle of bag n as drawn, where a runner touches it: first and third sit inside fair territory, home is the plate. */
export function touchPoint(n: number, into = new THREE.Vector3()): THREE.Vector3 {
  const k = ((n % 4) + 4) % 4;
  if (k === 0) return into.set(0, 0, -PLATE_DEPTH);
  basePoint(k, into);
  if (k !== 2) into.x += (k === 1 ? 1 : -1) * (BASE_SIZE / 2) * Math.SQRT2;
  return into;
}

const point = new THREE.Vector3();

/** Metres a runner still has to run to bag n: along the base paths for a bot, from where they stand for a free runner. */
export function toBag(runner: RunnerState, n: number): number {
  if (!runner.free) return Math.abs(n * BASE_PATH - runner.along);
  const first = n <= runner.touched ? n : runner.touched + 1;
  touchPoint(first, point);
  const legs = n > runner.touched ? n - runner.touched - 1 : 0;
  return Math.hypot(point.x - runner.position.x, point.z - runner.position.z) + legs * BASE_PATH;
}
