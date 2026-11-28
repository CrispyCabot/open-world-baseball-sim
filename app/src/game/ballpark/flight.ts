import * as THREE from 'three';
import { BACKSTOP_Z, FENCE_HEIGHT, FENCE_RADIUS, FIELD_HALF_WIDTH, FOUL_ANGLE, fenceReach } from './field.js';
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

function bounce(position: THREE.Vector3, v: THREE.Vector3, nx: number, nz: number, back: THREE.Vector2) {
  const radial = v.x * nx + v.z * nz;
  v.x -= 1.4 * radial * nx;
  v.z -= 1.4 * radial * nz;
  position.x = back.x;
  position.z = back.y;
}

/** Steps a batted ball with gravity, drag, spin, bounces, the outfield and side fences, and the backstop. */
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

      if (!homeRun && wasInside && after >= reach && !foul(position)) {
        if (position.y > FENCE_HEIGHT) homeRun = true;
        else if (reach < FENCE_RADIUS - 0.01) {
          const side = Math.sign(position.x);
          bounce(position, v, side, 0, new THREE.Vector2(side * (FIELD_HALF_WIDTH - 0.05), position.z));
        } else {
          const nx = position.x / after;
          const nz = position.z / after;
          bounce(position, v, nx, nz, new THREE.Vector2(nx * (FENCE_RADIUS - 0.05), nz * (FENCE_RADIUS - 0.05)));
        }
      } else if (!homeRun && Math.abs(position.x) > FIELD_HALF_WIDTH && position.y < FENCE_HEIGHT && foul(position)) {
        foulFence = true;
        const side = Math.sign(position.x);
        bounce(position, v, side, 0, new THREE.Vector2(side * (FIELD_HALF_WIDTH - 0.05), position.z));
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
    if (rolling && Math.hypot(v.x, v.z) < 0.05) break;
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
