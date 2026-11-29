import * as THREE from 'three';
import { BACKSTOP_Z, CONTACT_Z, INFIELD_SCALE, pitchRelease } from './field.js';
import { BALL_RADIUS, GRAVITY, airAcceleration } from './flight.js';
import type { Pitch } from './Pitch.js';
import type { PitchKind, PitchSpec } from './PitchSpec.js';
import { callPitch, faceDistance } from './zone.js';

export const PITCH_STEP = 1 / 480;
const SUB = 2;
const MAX_TIME = 3;
const AIM_PASSES = 6;
const RPM = (2 * Math.PI) / 60;

function axis(tilt: number, backspin: number): THREE.Vector3 {
  const angle = THREE.MathUtils.degToRad(tilt);
  return new THREE.Vector3(backspin * Math.cos(angle), -Math.sin(angle), 0);
}

export const PITCHES: Record<PitchKind, PitchSpec> = {
  fastball: { name: 'fastball', speedFactor: 1, rpm: 2300, axis: axis(30, 1) },
  sinker: { name: 'sinker', speedFactor: 0.97, rpm: 2150, axis: axis(60, 1) },
  slider: { name: 'slider', speedFactor: 0.88, rpm: 2450, axis: axis(-75, -1) },
  changeup: { name: 'changeup', speedFactor: 0.86, rpm: 1800, axis: axis(50, 1) },
  curveball: { name: 'curveball', speedFactor: 0.78, rpm: 2600, axis: axis(-35, -1) },
};

const NO_SPIN = new THREE.Vector3();

/** The path from release and the index of its first bounce (the last index if it never bounces). */
function fly(release: THREE.Vector3, velocity: THREE.Vector3, spin: THREE.Vector3, untilPlate: boolean): [THREE.Vector3[], number] {
  const position = release.clone();
  const v = velocity.clone();
  const acceleration = new THREE.Vector3();
  const path = [position.clone()];
  const dt = PITCH_STEP / SUB;
  let bounce = -1;
  for (let t = 0; t < MAX_TIME; t += PITCH_STEP) {
    for (let s = 0; s < SUB; s++) {
      v.addScaledVector(airAcceleration(v, bounce < 0 ? spin : NO_SPIN, acceleration), dt);
      position.addScaledVector(v, dt);
      if (!untilPlate && position.y < BALL_RADIUS && v.y < 0) {
        position.y = BALL_RADIUS;
        if (bounce < 0) bounce = path.length;
        v.set(v.x * 0.7, -v.y * 0.4, v.z * 0.7);
      }
    }
    path.push(position.clone());
    if (position.z < (untilPlate ? CONTACT_Z - 0.5 : BACKSTOP_Z + 0.3)) break;
  }
  return [path, bounce < 0 ? path.length - 1 : bounce];
}

/** Seconds from the start of a path until it first reaches z, interpolated between samples. */
export function timeToReach(path: readonly THREE.Vector3[], z: number, step: number): number {
  for (let n = 0; n < path.length - 1; n++) {
    const a = path[n];
    const b = path[n + 1];
    if (a && b && a.z >= z && b.z < z) return (n + (a.z - z) / (a.z - b.z)) * step;
  }
  return Infinity;
}

/** Where a path is at time t, interpolated between samples. */
export function pathAt(path: readonly THREE.Vector3[], t: number, step: number, into: THREE.Vector3): THREE.Vector3 {
  const index = Math.max(0, t / step);
  const n = Math.min(path.length - 1, Math.floor(index));
  const a = path[n];
  const b = path[n + 1] ?? a;
  if (!a || !b) return into.set(0, 0, 0);
  return into.lerpVectors(a, b, Math.min(1, index - n));
}

/**
 * Throws a pitch from release so that, with its spin, it crosses the contact plane at target (x, height).
 * The release velocity is found by re-aiming at the miss a few times.
 */
export function throwPitch(kind: PitchKind, fastball: number, release: THREE.Vector3, target: THREE.Vector2, spinShare = 1): Pitch {
  const spec = PITCHES[kind];
  const speed = fastball * spec.speedFactor;
  const spin = spec.axis.clone().multiplyScalar(spec.rpm * RPM * spinShare);
  const time = (release.z - CONTACT_Z) / speed;
  const velocity = new THREE.Vector3((target.x - release.x) / time, (target.y - release.y) / time + 0.5 * GRAVITY * time, -speed);
  const at = new THREE.Vector3();
  for (let pass = 0; pass < AIM_PASSES; pass++) {
    const [path] = fly(release, velocity, spin, true);
    const t = timeToReach(path, CONTACT_Z, PITCH_STEP);
    if (!Number.isFinite(t)) break;
    pathAt(path, t, PITCH_STEP, at);
    velocity.x += (target.x - at.x) / t;
    velocity.y += (target.y - at.y) / t;
  }
  const [path, bounce] = fly(release, velocity, spin, false);
  const crossAt = timeToReach(path, CONTACT_Z, PITCH_STEP);
  const call = callPitch(path.slice(0, bounce + 1));
  const marker = Number.isFinite(crossAt) ? pathAt(path, crossAt, PITCH_STEP, new THREE.Vector3()) : (path[path.length - 1] ?? release).clone();
  if (call.strike && call.at && faceDistance(marker.x, marker.y) > BALL_RADIUS) marker.set(call.at.x, call.at.y, CONTACT_Z);
  return { kind, speed: velocity.length(), path, crossAt, call, inDirt: bounce * PITCH_STEP < crossAt, marker };
}

/**
 * A pitch from the mound in use. Its speed scales with the infield's size as well as the distance does, so a
 * pitch at a given difficulty takes as long to reach the plate on every field.
 */
export function pitchFromMound(kind: PitchKind, fastball: number, target: THREE.Vector2, spinShare = 1): Pitch {
  return throwPitch(kind, fastball * INFIELD_SCALE, pitchRelease(), target, spinShare);
}

/** The ball's centre and velocity as the pitch reaches the contact plane. */
export function crossing(pitch: Pitch): { ball: THREE.Vector3; velocity: THREE.Vector3 } {
  const ball = pathAt(pitch.path, pitch.crossAt, PITCH_STEP, new THREE.Vector3());
  const velocity = pathAt(pitch.path, pitch.crossAt + PITCH_STEP, PITCH_STEP, new THREE.Vector3()).sub(ball).divideScalar(PITCH_STEP);
  return { ball, velocity };
}
