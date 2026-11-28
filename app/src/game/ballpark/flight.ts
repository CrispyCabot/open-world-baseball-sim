import * as THREE from 'three';
import { BACKSTOP_Z, FENCE_HEIGHT, FENCE_RADIUS, FIELD_HALF_WIDTH, FOUL_ANGLE, fenceReach } from './field.js';
import type { HitKind, HitResult } from './HitResult.js';

export const GRAVITY = 9.81;
export const PATH_STEP = 1 / 60;
export const BALL_RADIUS = 0.037;
const DRAG = 0.0042;
const SUB = 4;
const MAX_TIME = 14;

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

/** Steps a batted ball with gravity, drag, bounces, the outfield and side fences, and the backstop. */
export function flyBall(start: THREE.Vector3, velocity: THREE.Vector3, launch: number): HitResult {
  const position = start.clone();
  const v = velocity.clone();
  const path = [position.clone()];
  let landing = -1;
  let landingPoint: THREE.Vector3 | null = null;
  let homeRun = false;
  let foulFence = false;
  let rolling = false;
  const dt = PATH_STEP / SUB;

  for (let t = 0; t < MAX_TIME; t += PATH_STEP) {
    for (let s = 0; s < SUB; s++) {
      const wasInside = Math.hypot(position.x, position.z) < fenceReach(position.x, position.z);
      if (!rolling) {
        const speed = v.length();
        v.addScaledVector(v, -DRAG * speed * dt);
        v.y -= GRAVITY * dt;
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
  else if (foulFence || (foul(lands) && distance > 1)) kind = 'foul';
  else if (launch > 25) kind = 'fly';
  else if (launch > 10) kind = 'line';
  else kind = 'ground';
  return { kind, path, landing: Math.max(0, landing), distance };
}
