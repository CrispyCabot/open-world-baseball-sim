import * as THREE from 'three';
import { BACKSTOP_Z, FENCE_HEIGHT, FOUL_ANGLE, fenceNormal, fenceReach } from './field.js';
import type { HitKind, HitResult } from './HitResult.js';

export const GRAVITY = 9.81;
export const PATH_STEP = 1 / 60;
export const BALL_RADIUS = 0.037;
/** Air density times the ball's cross-section over twice its mass (1.2 kg/m3, 0.145 kg). */
const AIR = 0.0174;
const DRAG_COEFFICIENT = 0.35;
const SPIN_DECAY_TIME = 25;
const SUB = 4;
const MAX_TIME = 14;
/** Metres past the wall a ball has to come down to stay there, well clear of any glove at the wall. */
const OUT_OF_PARK = 3;

const cross = new THREE.Vector3();

/** Gravity, drag and the Magnus lift of a spinning ball (spin in rad/s, right-hand rule). */
export function airAcceleration(v: THREE.Vector3, spin: THREE.Vector3, into: THREE.Vector3): THREE.Vector3 {
  const speed = v.length();
  into.copy(v).multiplyScalar(-AIR * DRAG_COEFFICIENT * speed);
  const omega = spin.length();
  if (omega > 0 && speed > 0) {
    const s = (BALL_RADIUS * omega) / speed;
    const lift = s / (0.4 + 2.32 * s);
    into.addScaledVector(cross.crossVectors(spin, v), (AIR * lift * speed) / omega);
  }
  into.y -= GRAVITY;
  return into;
}

function foul(position: THREE.Vector3): boolean {
  return Math.abs(Math.atan2(position.x, position.z)) > FOUL_ANGLE;
}

const normal = new THREE.Vector2();

/** Bounces the ball back off the wall it has just reached, and puts it back on the field side of it. */
function bounce(position: THREE.Vector3, v: THREE.Vector3, reach: number) {
  fenceNormal(position.x, position.z, normal);
  const into = v.x * normal.x + v.z * normal.y;
  if (into > 0) {
    v.x -= 1.4 * into * normal.x;
    v.z -= 1.4 * into * normal.y;
  }
  const scale = (reach - 0.05) / Math.hypot(position.x, position.z);
  position.x *= scale;
  position.z *= scale;
}

/**
 * Steps a batted ball with gravity, drag, spin, bounces, the walls of the field in use and the backstop. A ball that
 * comes down out of the park stays where it lands.
 */
export function flyBall(start: THREE.Vector3, velocity: THREE.Vector3, spinning: THREE.Vector3): HitResult {
  const position = start.clone();
  const v = velocity.clone();
  const spin = spinning.clone();
  const exitSpeed = v.length();
  const launch = THREE.MathUtils.radToDeg(Math.atan2(v.y, Math.hypot(v.x, v.z)));
  const path = [position.clone()];
  const acceleration = new THREE.Vector3();
  let landing = -1;
  let landingPoint: THREE.Vector3 | null = null;
  let homeRun = false;
  let foulFence = false;
  let rolling = false;
  let settled = false;
  const dt = PATH_STEP / SUB;
  const decay = Math.exp(-dt / SPIN_DECAY_TIME);

  for (let t = 0; t < MAX_TIME; t += PATH_STEP) {
    for (let s = 0; s < SUB; s++) {
      const wasInside = Math.hypot(position.x, position.z) < fenceReach(position.x, position.z);
      if (!rolling) {
        v.addScaledVector(airAcceleration(v, spin, acceleration), dt);
        spin.multiplyScalar(decay);
      } else {
        const ground = Math.hypot(v.x, v.z);
        const slow = Math.max(0, ground - 5 * dt);
        if (ground > 0) v.multiplyScalar(slow / ground);
      }
      position.addScaledVector(v, dt);
      const after = Math.hypot(position.x, position.z);
      const reach = fenceReach(position.x, position.z);

      if (!homeRun && wasInside && after >= reach) {
        if (foul(position)) {
          if (position.y < FENCE_HEIGHT) {
            foulFence = true;
            bounce(position, v, reach);
          }
        } else if (position.y > FENCE_HEIGHT) homeRun = true;
        else bounce(position, v, reach);
      }
      if (position.z < BACKSTOP_Z + 0.2) {
        position.z = BACKSTOP_Z + 0.2;
        v.set(v.x * 0.2, Math.min(v.y, 0), Math.abs(v.z) * 0.1);
      }
      if (position.y < BALL_RADIUS && !rolling) {
        position.y = BALL_RADIUS;
        spin.set(0, 0, 0);
        if (!landingPoint) {
          landingPoint = position.clone();
          landing = path.length;
          settled = after >= reach + OUT_OF_PARK;
          if (settled) break;
        }
        v.y = -v.y * 0.42;
        v.x *= 0.72;
        v.z *= 0.72;
        if (v.y < 1.2) {
          v.y = 0;
          rolling = true;
        }
      }
    }
    path.push(position.clone());
    if (settled || (rolling && Math.hypot(v.x, v.z) < 0.05)) break;
  }

  const lands = landingPoint ?? position;
  const distance = Math.hypot(lands.x, lands.z);
  let kind: HitKind;
  if (homeRun) kind = 'homeRun';
  else if (foulFence || (foul(lands) && distance > 1) || lands.z < 0) kind = 'foul';
  else if (launch > 25) kind = 'fly';
  else if (launch > 10) kind = 'line';
  else kind = 'ground';
  return { kind, path, landing: Math.max(0, landing), distance, exitSpeed, launch };
}
