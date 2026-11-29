import { DEFAULT_STAT } from '@owbs/shared';
import * as THREE from 'three';
import { fieldThrowFactor } from '../../stats/effects.js';
import { PATH_STEP, airAcceleration } from '../flight.js';

/** Bots and automatic throws aim to arrive at chest height over the target point. */
export const THROW_HEIGHT = 1.3;
export const RELEASE_HEIGHT = 1.8;
const RELEASE_AHEAD = 0.3;
const SUB = 4;
const LOB = 0.62;
const LOW = -0.35;
const PASSES = 22;
const NO_SPIN = new THREE.Vector3();

export function throwSpeed(power: number, strength = DEFAULT_STAT): number {
  return THREE.MathUtils.lerp(12, 38, THREE.MathUtils.clamp(power, 0, 1)) * fieldThrowFactor(strength);
}

/** Where the ball leaves the hand for a throw along `direction` (its ground part is used). */
export function releasePoint(position: THREE.Vector3, direction: THREE.Vector3, into = new THREE.Vector3()): THREE.Vector3 {
  const flat = Math.hypot(direction.x, direction.z) || 1;
  return into.set(position.x + (direction.x / flat) * RELEASE_AHEAD, position.y + RELEASE_HEIGHT, position.z + (direction.z / flat) * RELEASE_AHEAD);
}

/** A unit direction from a yaw (as fielder headings: atan2 of x over z) and an elevation above level, both in radians. */
export function aimDirection(yaw: number, elevation: number, into = new THREE.Vector3()): THREE.Vector3 {
  const flat = Math.cos(elevation);
  return into.set(Math.sin(yaw) * flat, Math.sin(elevation), Math.cos(yaw) * flat);
}

function launch(direction: THREE.Vector2, speed: number, angle: number): THREE.Vector3 {
  const flat = Math.cos(angle) * speed;
  return new THREE.Vector3(direction.x * flat, Math.sin(angle) * speed, direction.y * flat);
}

const position = new THREE.Vector3();
const v = new THREE.Vector3();
const acceleration = new THREE.Vector3();

/** Height of a throw as it passes `reach` metres out, stepped exactly like flyBall; -Infinity if it lands first. */
function heightAt(from: THREE.Vector3, velocity: THREE.Vector3, reach: number): number {
  position.copy(from);
  v.copy(velocity);
  const dt = PATH_STEP / SUB;
  for (let t = 0; t < 6; t += dt) {
    const x = position.x;
    const z = position.z;
    const y = position.y;
    v.addScaledVector(airAcceleration(v, NO_SPIN, acceleration), dt);
    position.addScaledVector(v, dt);
    const before = Math.hypot(x - from.x, z - from.z);
    const after = Math.hypot(position.x - from.x, position.z - from.z);
    if (after >= reach) return y + ((position.y - y) * (reach - before)) / Math.max(1e-6, after - before);
    if (position.y < 0) return -Infinity;
  }
  return -Infinity;
}

/**
 * The release velocity of a throw of the given speed that arrives at THROW_HEIGHT over the target, on the low
 * arc; a throw too weak to get there goes up at a lob angle and falls short. Only bots and automatic throws
 * use it: a manual throw goes exactly where the player aims it.
 */
export function aimThrow(from: THREE.Vector3, target: THREE.Vector3, speed: number): THREE.Vector3 {
  const direction = new THREE.Vector2(target.x - from.x, target.z - from.z);
  const reach = direction.length();
  if (reach < 0.01) return new THREE.Vector3(0, -speed, 0);
  direction.divideScalar(reach);
  if (heightAt(from, launch(direction, speed, LOB), reach) < THROW_HEIGHT) return launch(direction, speed, LOB);
  let low = LOW;
  let high = LOB;
  for (let pass = 0; pass < PASSES; pass++) {
    const middle = (low + high) / 2;
    if (heightAt(from, launch(direction, speed, middle), reach) < THROW_HEIGHT) low = middle;
    else high = middle;
  }
  return launch(direction, speed, (low + high) / 2);
}

/** The direction a fielder standing at `position` throws in to hit `target` at the given power and Strength. */
export function throwToward(position: THREE.Vector3, target: THREE.Vector3, power: number, strength = DEFAULT_STAT): THREE.Vector3 {
  const flat = new THREE.Vector3(target.x - position.x, 0, target.z - position.z);
  return aimThrow(releasePoint(position, flat), target, throwSpeed(power, strength)).normalize();
}
