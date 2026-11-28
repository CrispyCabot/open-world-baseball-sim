import * as THREE from 'three';
import type { BattedBall } from '../BattedBall.js';
import { flyBall } from '../flight.js';

const RPM = (2 * Math.PI) / 60;
const PASSES = 30;

function along(yaw: number, launch: number, speed: number): THREE.Vector3 {
  const angle = THREE.MathUtils.degToRad(launch);
  return new THREE.Vector3(Math.sin(yaw) * Math.cos(angle), Math.sin(angle), Math.cos(yaw) * Math.cos(angle)).multiplyScalar(speed);
}

/** Spin about the horizontal axis across the ball's line: positive is topspin, negative backspin. */
function spinAcross(yaw: number, rpm: number): THREE.Vector3 {
  return new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(rpm * RPM);
}

/** A ground ball straight along the line from the start over `toward`, with topspin. */
export function groundBall(start: THREE.Vector3, toward: THREE.Vector3, speed: number, launch: number): BattedBall {
  const yaw = Math.atan2(toward.x - start.x, toward.z - start.z);
  return { velocity: along(yaw, launch, speed), spin: spinAcross(yaw, 1400) };
}

/** A fly ball with backspin at the given launch angle whose exit speed is solved so it first lands on `landing`. */
export function flyBallTo(start: THREE.Vector3, landing: THREE.Vector3, launch: number): BattedBall {
  const yaw = Math.atan2(landing.x - start.x, landing.z - start.z);
  const reach = Math.hypot(landing.x, landing.z);
  const spin = spinAcross(yaw, -1900);
  let low = 10;
  let high = 60;
  for (let pass = 0; pass < PASSES; pass++) {
    const middle = (low + high) / 2;
    if (flyBall(start, along(yaw, launch, middle), spin).distance < reach) low = middle;
    else high = middle;
  }
  return { velocity: along(yaw, launch, (low + high) / 2), spin };
}
