import * as THREE from 'three';
import { BALLPARK_LOT, CURB_HEIGHT } from '../layout.js';

const FOOT = 0.3048;

/** Field space: origin at the back tip of home plate, +Z toward centre field, +X toward third base. */
const LOT_MARGIN = 2.5;

/** Home plate sits near the north edge of the lot, so the field opens out south across it. */
export const HOME = new THREE.Vector3((BALLPARK_LOT.x0 + BALLPARK_LOT.x1) / 2, CURB_HEIGHT, BALLPARK_LOT.z0 + 15);
export const MOUND = 18.44;
export const BASE_PATH = 27.43;
export const FENCE_RADIUS = 250 * FOOT;
export const FENCE_HEIGHT = 8 * FOOT;
export const FOUL_ANGLE = Math.PI / 4;
export const BACKSTOP_Z = -12;
export const BACKSTOP_HALF = 10;
export const BACKSTOP_HEIGHT = 6;
export const ENTRANCE: [number, number] = [10, 16];
export const BATTERS_BOX = { x0: 0.37, x1: 1.59, z0: -0.9, z1: 0.9 };
export const STANCE = new THREE.Vector3(0.98, 0, 0.05);
export const CONTACT_Z = 0.3;
export const BAT_RACK = new THREE.Vector3(5.5, 0, -6);
export const BOARD = new THREE.Vector3(19, 0, -7.5);
export const PITCHER = new THREE.Vector3(0, 0.25, MOUND);

export function toWorld(local: THREE.Vector3, into = new THREE.Vector3()): THREE.Vector3 {
  return into.copy(local).add(HOME);
}

export function toField(world: THREE.Vector3, into = new THREE.Vector3()): THREE.Vector3 {
  return into.copy(world).sub(HOME);
}

export function feet(metres: number): number {
  return Math.round(metres / FOOT);
}

/** Half the width the side fences stand apart at, inside the starting lot. */
export const LOT_HALF_WIDTH = (BALLPARK_LOT.x1 - BALLPARK_LOT.x0) / 2 - LOT_MARGIN;

/** Half the width the fences may use. A bigger park moves it out; every fence and the ball's flight read it live. */
export let FIELD_HALF_WIDTH = LOT_HALF_WIDTH;

export function setFieldHalfWidth(width: number) {
  FIELD_HALF_WIDTH = width;
}

/** How far the outfield fence is from home plate in the direction of (x, z): a 250 ft arc cut off by the lot's sides. */
export function fenceReach(x: number, z: number): number {
  const distance = Math.hypot(x, z);
  return Math.abs(x) * FENCE_RADIUS > FIELD_HALF_WIDTH * distance ? (FIELD_HALF_WIDTH * distance) / Math.abs(x) : FENCE_RADIUS;
}

/** The foul pole on each side, where the foul line meets the fence. */
export function foulPole(side: number): THREE.Vector2 {
  const reach = fenceReach(Math.sin(FOUL_ANGLE), Math.cos(FOUL_ANGLE));
  return new THREE.Vector2(side * Math.sin(FOUL_ANGLE) * reach, Math.cos(FOUL_ANGLE) * reach);
}

/** The outfield fence from pole to pole, in field space. */
export function fenceLine(): THREE.Vector2[] {
  const spread = Math.min(FOUL_ANGLE, Math.asin(Math.min(1, FIELD_HALF_WIDTH / FENCE_RADIUS)));
  const arc = Array.from({ length: 49 }, (_, n) => {
    const angle = -spread + (2 * spread * n) / 48;
    return new THREE.Vector2(Math.sin(angle) * FENCE_RADIUS, Math.cos(angle) * FENCE_RADIUS);
  });
  return spread < FOUL_ANGLE ? [foulPole(-1), ...arc, foulPole(1)] : arc;
}

/** Side of a drawn base; first and third sit wholly in fair territory with an edge on the foul line. */
export const BASE_SIZE = 0.7;
/** Where fielding practice puts the player: shortstop for ground balls, centre field for fly balls. */
export const SHORTSTOP = new THREE.Vector3(12, 0, 31.5);
export const CENTRE_FIELD = new THREE.Vector3(0, 0, 54);
