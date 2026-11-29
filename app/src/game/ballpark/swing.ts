import { DEFAULT_STAT } from '@owbs/shared';
import * as THREE from 'three';
import { batSpeedFactor } from '../stats/effects.js';
import type { BattedBall } from './BattedBall.js';
import { BALL_RADIUS } from './flight.js';
import type { SwingInput } from './SwingInput.js';

/** How late or early the bat can come through square and still meet the ball. */
export const TIMING_WINDOW = 0.1;
/** Close enough to square to call the timing perfect. */
export const PERFECT_TIMING = 0.02;
const SWEEP_RATE = 6;
const INSIDE_TURN = 0.6;
const PIVOT = 1;
const ATTACK = THREE.MathUtils.degToRad(8);
/** Share of full rolling grip the ball reaches across the bat's face. */
const GRIP = 0.6;
const lerp = THREE.MathUtils.lerp;

export function batSpeed(power: number, strength = DEFAULT_STAT): number {
  return lerp(12, 30, power) * batSpeedFactor(strength);
}

const UP = new THREE.Vector3(0, 1, 0);

/** How squarely and how near the sweet spot the bat met the ball, 0 to 1, from the same geometry as batContact; for its sound. */
export function contactQuality({ ball, aim, bat: shape }: Pick<SwingInput, 'ball' | 'aim' | 'bat'>): number {
  const along = aim.x - ball.x;
  const reach = BALL_RADIUS + shape.radius(along);
  const sin = THREE.MathUtils.clamp((ball.y - aim.y) / reach, -1, 1);
  const sweet = THREE.MathUtils.clamp(shape.efficiency(along) / shape.efficiency(0), 0, 1);
  return sweet * Math.sqrt(1 - sin * sin);
}

/**
 * The batted ball from a cylinder-on-sphere collision, or null on a miss. Nothing here is random:
 * the bat's height against the ball sets the contact normal (launch and backspin or topspin), where on the bat
 * it meets sets the bat speed and efficiency, and timing turns the bat toward the pull or opposite field.
 */
export function batContact({ ball, velocity, aim, timing, power, strength, bat: shape }: SwingInput): BattedBall | null {
  const along = aim.x - ball.x;
  const offset = ball.y - aim.y;
  const reach = BALL_RADIUS + shape.radius(along);
  if (Math.abs(timing) > TIMING_WINDOW || along > shape.tip || along < shape.hands || Math.abs(offset) >= reach) return null;

  const turn = -timing * SWEEP_RATE - along * INSIDE_TURN;
  const axis = new THREE.Vector3(-Math.cos(turn), 0, Math.sin(turn));
  const facing = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
  const speed = batSpeed(power, strength) * (1 + along / PIVOT);
  const bat = facing.multiplyScalar(speed * Math.cos(ATTACK)).addScaledVector(UP, speed * Math.sin(ATTACK));

  const relative = velocity.clone().sub(bat);
  const square = relative.clone().addScaledVector(axis, -relative.dot(axis)).normalize().negate();
  const lift = UP.clone().addScaledVector(square, -UP.dot(square)).addScaledVector(axis, -UP.dot(axis)).normalize();
  const sin = offset / reach;
  const normal = square.multiplyScalar(Math.sqrt(1 - sin * sin)).addScaledVector(lift, sin);

  const q = shape.efficiency(along);
  const outward = q * -velocity.dot(normal) + (1 + q) * bat.dot(normal);
  const slide = relative.clone().addScaledVector(normal, -relative.dot(normal));
  const sliding = slide.length();
  const out = bat
    .clone()
    .addScaledVector(normal, -bat.dot(normal))
    .addScaledVector(slide, 1 - GRIP / 3.5)
    .addScaledVector(normal, outward);
  const spin = sliding > 0 ? new THREE.Vector3().crossVectors(normal, slide).multiplyScalar(((2.5 * GRIP) / 3.5) / BALL_RADIUS) : new THREE.Vector3();
  return { velocity: out, spin };
}
