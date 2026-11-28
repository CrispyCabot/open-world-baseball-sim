import * as THREE from 'three';
import type { BattedBall } from './BattedBall.js';
import { BALL_RADIUS } from './flight.js';
import type { SwingInput } from './SwingInput.js';

/** Along the bat from the sweet spot, positive toward the tip: the tip, the top hand and the knob. */
export const BAT_TIP = 0.16;
export const BAT_HANDS = -0.5;
export const BAT_KNOB = -0.7;
/** How late or early the bat can come through square and still meet the ball. */
export const TIMING_WINDOW = 0.1;
const SWEEP_RATE = 6;
const INSIDE_TURN = 0.6;
const PIVOT = 1;
const ATTACK = THREE.MathUtils.degToRad(8);
/** Share of full rolling grip the ball reaches across the bat's face. */
const GRIP = 0.6;
const lerp = THREE.MathUtils.lerp;

/** The bat's radius at a point along it, from the dimensions in bat.ts. */
export function batRadius(along: number): number {
  if (along >= -0.04) return 0.033;
  if (along >= -0.34) return lerp(0.014, 0.033, (along + 0.34) / 0.3);
  return 0.014;
}

export function batSpeed(power: number): number {
  return lerp(12, 30, power);
}

/**
 * Collision efficiency at a point along the bat: exit speed is q times the pitch speed plus (1 + q) times
 * the bat speed. The ball's restitution falls off away from the sweet spot and the bat's effective mass drops.
 */
function efficiency(along: number): number {
  const width = along > 0 ? 0.12 : 0.28;
  const restitution = 0.5 * Math.exp(-((along / width) ** 2));
  const massRatio = 0.22 + along * along;
  return (restitution - massRatio) / (1 + massRatio);
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * The batted ball from a cylinder-on-sphere collision, or null on a miss. Nothing here is random:
 * the bat's height against the ball sets the contact normal (launch and backspin or topspin), where on the bat
 * it meets sets the bat speed and efficiency, and timing turns the bat toward the pull or opposite field.
 */
export function batContact({ ball, velocity, aim, timing, power }: SwingInput): BattedBall | null {
  const along = aim.x - ball.x;
  const offset = ball.y - aim.y;
  const reach = BALL_RADIUS + batRadius(along);
  if (Math.abs(timing) > TIMING_WINDOW || along > BAT_TIP || along < BAT_HANDS || Math.abs(offset) >= reach) return null;

  const turn = -timing * SWEEP_RATE - along * INSIDE_TURN;
  const axis = new THREE.Vector3(-Math.cos(turn), 0, Math.sin(turn));
  const facing = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
  const speed = batSpeed(power) * (1 + along / PIVOT);
  const bat = facing.multiplyScalar(speed * Math.cos(ATTACK)).addScaledVector(UP, speed * Math.sin(ATTACK));

  const relative = velocity.clone().sub(bat);
  const square = relative.clone().addScaledVector(axis, -relative.dot(axis)).normalize().negate();
  const lift = UP.clone().addScaledVector(square, -UP.dot(square)).addScaledVector(axis, -UP.dot(axis)).normalize();
  const sin = offset / reach;
  const normal = square.multiplyScalar(Math.sqrt(1 - sin * sin)).addScaledVector(lift, sin);

  const q = efficiency(along);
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
