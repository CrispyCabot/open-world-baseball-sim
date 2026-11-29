import { DEFAULT_STAT } from '@owbs/shared';
import * as THREE from 'three';
import { GRAVITY } from '../ballpark/flight.js';
import { diveSpeedFactor } from '../stats/effects.js';
import type { LeapState } from './LeapState.js';

export { GRAVITY };
export const JUMP_LIFT = 5;
/** Seconds a jump press stays readable, longer than a frame, so a press just before landing still jumps. */
export const JUMP_WINDOW = 0.15;
export const DIVE_LIFT = 2.6;
/** Seconds in the air on a dive, from its lift. */
export const DIVE_AIR = (2 * DIVE_LIFT) / GRAVITY;
export const DIVE_SLIDE = 0.14;
export const GET_UP = 0.26;
export const DIVE_TOTAL = DIVE_AIR + DIVE_SLIDE + GET_UP;
const DIVE_SPEED = 7.5;
const DIVE_BOOST = 2;
const MAX_DIVE_SPEED = 10;
const DIVE_IN = 0.12;
const REACH_UP = 0.1;

/** The words every prompt uses for the two moves, with the bound keys filled in by the page. */
export const LEAP_HINT = '{jump} to jump, {dive} to dive';

export function newLeaps(): LeapState {
  return { diveAt: null, diveDirection: new THREE.Vector2(), diveSpeed: 0, jumpAt: null, jumpLift: 0, readyAt: 0 };
}

export function clearLeaps(leap: LeapState) {
  leap.diveAt = null;
  leap.jumpAt = null;
  leap.readyAt = 0;
}

export function jumpAir(lift = JUMP_LIFT): number {
  return (2 * lift) / GRAVITY;
}

/** Ends a dive once the body is back up and a jump once its time in the air is over. */
export function settleLeaps(leap: LeapState, clock: number) {
  if (leap.diveAt !== null && clock >= leap.readyAt) leap.diveAt = null;
  if (leap.jumpAt !== null && clock - leap.jumpAt >= jumpAir(leap.jumpLift)) leap.jumpAt = null;
}

/** A jump that came down early, on something higher than it left from, is over and frees the body at once. */
export function landJump(leap: LeapState, clock: number) {
  if (leap.jumpAt === null) return;
  leap.jumpAt = null;
  if (leap.diveAt === null) leap.readyAt = Math.min(leap.readyAt, clock);
}

export function sinceDive(leap: LeapState, clock: number): number {
  return leap.diveAt === null ? Infinity : clock - leap.diveAt;
}

/** True from take-off until the slide stops. */
export function diving(leap: LeapState, clock: number): boolean {
  return sinceDive(leap, clock) < DIVE_AIR + DIVE_SLIDE;
}

/** True while getting back up after a dive. */
export function gettingUp(leap: LeapState, clock: number): boolean {
  return !diving(leap, clock) && leap.diveAt !== null && clock < leap.readyAt;
}

export function jumping(leap: LeapState): boolean {
  return leap.jumpAt !== null;
}

/** True from any take-off until the body can move and act again. */
export function leaping(leap: LeapState, clock: number): boolean {
  return clock < leap.readyAt;
}

/**
 * A dive is a leap along `move`, or `heading` when standing still: faster than a sprint, carrying on from the
 * speed already going that way, and a little further with more Speed. Returns the heading it faces.
 */
export function startDive(leap: LeapState, clock: number, move: THREE.Vector2, heading: number, velocity: THREE.Vector3, speed = DEFAULT_STAT): number {
  const direction = leap.diveDirection;
  if (move.lengthSq() > 0.01) direction.copy(move).normalize();
  else direction.set(Math.sin(heading), Math.cos(heading));
  const carried = velocity.x * direction.x + velocity.z * direction.y;
  const factor = diveSpeedFactor(speed);
  leap.diveSpeed = THREE.MathUtils.clamp(carried + DIVE_BOOST, DIVE_SPEED * factor, MAX_DIVE_SPEED * factor);
  leap.diveAt = clock;
  leap.jumpAt = null;
  leap.readyAt = clock + DIVE_TOTAL;
  return Math.atan2(direction.x, direction.y);
}

/** Straight up at `lift`, keeping the ground speed already going. */
export function startJump(leap: LeapState, clock: number, lift = JUMP_LIFT) {
  leap.jumpLift = lift;
  leap.jumpAt = clock;
  leap.readyAt = clock + jumpAir(lift);
}

/** Writes the dive's ground velocity (full in the air, easing off over the slide) and says whether it applies. */
export function diveVelocity(leap: LeapState, clock: number, into: THREE.Vector3): boolean {
  const since = sinceDive(leap, clock);
  const { x, y } = leap.diveDirection;
  if (since < DIVE_AIR) into.set(x * leap.diveSpeed, 0, y * leap.diveSpeed);
  else if (since < DIVE_AIR + DIVE_SLIDE) {
    const slide = leap.diveSpeed * 0.5 * (1 - (since - DIVE_AIR) / DIVE_SLIDE);
    into.set(x * slide, 0, y * slide);
  } else return false;
  return true;
}

/** Height above the take-off ground on flat ground, from the dive's or the jump's arc. */
export function leapHeight(leap: LeapState, clock: number): number {
  const air = sinceDive(leap, clock);
  if (air < DIVE_AIR) return Math.max(0, DIVE_LIFT * air - 0.5 * GRAVITY * air * air);
  if (leap.jumpAt === null) return 0;
  const up = clock - leap.jumpAt;
  return Math.max(0, leap.jumpLift * up - 0.5 * GRAVITY * up * up);
}

/** How far into a dive the body looks, from 0 standing to 1 stretched out, getting back up at the end. */
export function diveAmount(leap: LeapState, clock: number): number {
  if (leap.diveAt === null) return 0;
  return Math.max(0, Math.min(1, (clock - leap.diveAt) / DIVE_IN, (leap.readyAt - clock) / GET_UP));
}

/** How far the glove is raised for a jump, up quickly after take-off and down again just before landing. */
export function jumpAmount(leap: LeapState, clock: number): number {
  if (leap.jumpAt === null) return 0;
  const since = clock - leap.jumpAt;
  return Math.max(0, Math.min(1, since / REACH_UP, (jumpAir(leap.jumpLift) - since) / REACH_UP));
}
