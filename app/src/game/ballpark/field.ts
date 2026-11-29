import * as THREE from 'three';
import { BALLPARK_LOT, CURB_HEIGHT } from '../layout.js';
import type { FieldShape } from './FieldShape.js';

export const FOOT = 0.3048;

/** Field space: origin at the back tip of home plate, +Z toward center field, +X toward third base. */
const LOT_MARGIN = 2.5;

/** Home plate sits near the north edge of the lot, so the field opens out south across it. */
export const HOME = new THREE.Vector3((BALLPARK_LOT.x0 + BALLPARK_LOT.x1) / 2, CURB_HEIGHT, BALLPARK_LOT.z0 + 15);
export const FENCE_RADIUS = 250 * FOOT;
export const FENCE_HEIGHT = 8 * FOOT;
export const FOUL_ANGLE = Math.PI / 4;
export const BACKSTOP_Z = -12;
export const BACKSTOP_HALF = 10;
export const BACKSTOP_HEIGHT = 6;
export const ENTRANCE: [number, number] = [10, 16];
export const BATTERS_BOX = { x0: 0.37, x1: 1.59, z0: -0.9, z1: 0.9 };
export const STANCE = new THREE.Vector3(0.98, 0, 0.05);
/** Where a practice game's batter can jump to when they are far from the plate, toward the home dugout. */
export const ON_DECK = new THREE.Vector3(-4.5, 0, -2);
export const CONTACT_Z = 0.3;
export const BAT_RACK = new THREE.Vector3(5.5, 0, -6);
export const BOARD = new THREE.Vector3(19, 0, -7.5);

/** True for a field-space point over the right-handed batter's box, where walking in starts an at-bat. */
export function inBattersBox(at: THREE.Vector3): boolean {
  return at.x > BATTERS_BOX.x0 && at.x < BATTERS_BOX.x1 && at.z > BATTERS_BOX.z0 && at.z < BATTERS_BOX.z1;
}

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

/** The starting field: a 250 ft arc cut off by side walls just inside the lot, round a 60 ft infield. */
export const SANDLOT_SHAPE: FieldShape = { center: FENCE_RADIUS, lines: FENCE_RADIUS, sideWall: LOT_HALF_WIDTH, foulWidth: Infinity, bases: 60 * FOOT };

/** A regulation infield, which every other size is scaled from: 90 ft bases and the rubber 60 ft 6 in from the plate. */
export const REGULATION_BASES = 90 * FOOT;
const REGULATION_MOUND = 18.44;
const REGULATION_SHORTSTOP = new THREE.Vector3(12, 0, 31.5);

/** The infield in use, read live like FIELD_SHAPE: the base path, the plate to the rubber, and its size against regulation. */
export let BASE_PATH = SANDLOT_SHAPE.bases;
export let INFIELD_SCALE = BASE_PATH / REGULATION_BASES;
export let MOUND = REGULATION_MOUND * INFIELD_SCALE;
export const PITCHER = new THREE.Vector3(0, 0.25, MOUND);
/** Where ground ball practice puts the player. */
export const SHORTSTOP = REGULATION_SHORTSTOP.clone().multiplyScalar(INFIELD_SCALE);

/** Where the pitcher on the mound lets go of the ball. */
export function pitchRelease(into = new THREE.Vector3()): THREE.Vector3 {
  return into.set(0.35, PITCHER.y + 1.75, MOUND - 0.9);
}

/** The walls in use. A bigger park swaps it; every fence, the ball's flight and the fielders read it live. */
export let FIELD_SHAPE: FieldShape = SANDLOT_SHAPE;

/** How far the wall of a field shape is from home in the direction `angle` (0 to center field, positive toward third), and which wall that is. */
function wallAt(shape: FieldShape, angle: number): [number, number] {
  const across = Math.abs(Math.sin(angle));
  const fair = Math.abs(angle) <= FOUL_ANGLE;
  let reach = fair ? shape.lines + (shape.center - shape.lines) * Math.cos((angle / FOUL_ANGLE) * (Math.PI / 2)) : shape.lines;
  let wall = fair ? 0 : 1;
  if (across > 0 && shape.sideWall / across < reach) {
    reach = shape.sideWall / across;
    wall = 2;
  }
  const off = across - Math.cos(angle);
  if (off > 1e-6 && (shape.foulWidth * Math.SQRT2) / off < reach) {
    reach = (shape.foulWidth * Math.SQRT2) / off;
    wall = 3;
  }
  return [reach, wall];
}

export function shapeReach(shape: FieldShape, angle: number): number {
  return wallAt(shape, angle)[0];
}

/** The point on a field shape's wall in the direction `angle`. */
export function shapePoint(shape: FieldShape, angle: number): THREE.Vector2 {
  const reach = shapeReach(shape, angle);
  return new THREE.Vector2(Math.sin(angle) * reach, Math.cos(angle) * reach);
}

/** Where the center fielder sets up: 54 m out on the 250 ft field, three quarters of any extra depth further. */
export const CENTER_FIELD = new THREE.Vector3(0, 0, 54);

/** Puts a field shape in use; true when its infield is a different size from the one before. */
export function setFieldShape(shape: FieldShape): boolean {
  const resized = shape.bases !== BASE_PATH;
  FIELD_SHAPE = shape;
  CENTER_FIELD.z = 54 + 0.75 * (shape.center - FENCE_RADIUS);
  BASE_PATH = shape.bases;
  INFIELD_SCALE = BASE_PATH / REGULATION_BASES;
  MOUND = REGULATION_MOUND * INFIELD_SCALE;
  PITCHER.z = MOUND;
  SHORTSTOP.copy(REGULATION_SHORTSTOP).multiplyScalar(INFIELD_SCALE);
  return resized;
}

/** How far the wall is from home plate in the direction of (x, z), fair or foul. */
export function fenceReach(x: number, z: number): number {
  return shapeReach(FIELD_SHAPE, Math.atan2(x, z));
}

/** The wall's outward normal in the direction of (x, z), from its points either side. */
export function fenceNormal(x: number, z: number, into = new THREE.Vector2()): THREE.Vector2 {
  const angle = Math.atan2(x, z);
  const before = shapePoint(FIELD_SHAPE, angle - 0.002);
  const after = shapePoint(FIELD_SHAPE, angle + 0.002);
  into.set(after.y - before.y, before.x - after.x).normalize();
  if (into.x * x + into.y * z < 0) into.negate();
  return into;
}

/** The foul pole on each side, where the foul line meets the fence. */
export function foulPole(side: number): THREE.Vector2 {
  return shapePoint(FIELD_SHAPE, side * FOUL_ANGLE);
}

/** The angle where the wall meets the backstop's line behind home on one side. */
function backstopAngle(side: number): number {
  let low = Math.PI / 2;
  let high = Math.PI;
  for (let pass = 0; pass < 40; pass++) {
    const middle = (low + high) / 2;
    if (shapeReach(FIELD_SHAPE, side * middle) * Math.cos(middle) > BACKSTOP_Z) low = middle;
    else high = middle;
  }
  return side * low;
}

/** Points along the wall from one angle to another, with a point exactly wherever one wall gives way to the next. */
function wallBetween(from: number, to: number): THREE.Vector2[] {
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 0.017));
  const points: THREE.Vector2[] = [];
  let previous = from;
  for (let n = 0; n <= steps; n++) {
    const angle = from + ((to - from) * n) / steps;
    if (n > 0) {
      const corner = wallCorner(previous, angle);
      if (corner !== null) points.push(shapePoint(FIELD_SHAPE, corner));
    }
    points.push(shapePoint(FIELD_SHAPE, angle));
    previous = angle;
  }
  return points;
}

/** The angle between a and b where one wall gives way to another, or null when the same wall runs on. */
function wallCorner(a: number, b: number): number | null {
  const first = wallAt(FIELD_SHAPE, a)[1];
  if (wallAt(FIELD_SHAPE, b)[1] === first) return null;
  let low = a;
  let high = b;
  for (let pass = 0; pass < 30; pass++) {
    const middle = (low + high) / 2;
    if (wallAt(FIELD_SHAPE, middle)[1] === first) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** The outfield fence from pole to pole, in field space. */
export function fenceLine(): THREE.Vector2[] {
  return wallBetween(-FOUL_ANGLE, FOUL_ANGLE);
}

/** The foul territory wall on one side, from the backstop's line behind home out to the foul pole. */
export function sideWall(side: number): THREE.Vector2[] {
  return wallBetween(backstopAngle(side), side * FOUL_ANGLE);
}

/** Side of a drawn base; first and third sit wholly in fair territory with an edge on the foul line. */
export const BASE_SIZE = 0.7;
