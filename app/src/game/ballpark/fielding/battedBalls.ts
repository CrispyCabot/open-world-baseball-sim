import * as THREE from 'three';
import type { BattedBall } from '../BattedBall.js';
import { fenceReach } from '../field.js';
import { PATH_STEP, flyBall } from '../flight.js';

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

/** Height and seconds after contact where the ball's flight first reaches `reach` metres from home, or null if it never does. */
function passing(start: THREE.Vector3, ball: BattedBall, reach: number): { height: number; seconds: number } | null {
  const { path } = flyBall(start, ball.velocity, ball.spin);
  for (let n = 1; n < path.length; n++) {
    const a = path[n - 1];
    const b = path[n];
    if (!a || !b) break;
    const out = Math.hypot(b.x, b.z);
    if (out < reach) continue;
    const before = Math.hypot(a.x, a.z);
    const t = out > before ? (reach - before) / (out - before) : 0;
    return { height: THREE.MathUtils.lerp(a.y, b.y, t), seconds: (n - 1 + t) * PATH_STEP };
  }
  return null;
}

/** A line drive with backspin at `speed` whose launch is solved so it passes `through`'s distance from home at `height`. */
export function lineDriveThrough(start: THREE.Vector3, through: THREE.Vector3, height: number, speed: number): BattedBall {
  const yaw = Math.atan2(through.x - start.x, through.z - start.z);
  const reach = Math.hypot(through.x, through.z);
  const spin = spinAcross(yaw, -1500);
  let low = -5;
  let high = 35;
  for (let pass = 0; pass < PASSES; pass++) {
    const middle = (low + high) / 2;
    if ((passing(start, { velocity: along(yaw, middle, speed), spin }, reach)?.height ?? -1) < height) low = middle;
    else high = middle;
  }
  return { velocity: along(yaw, (low + high) / 2, speed), spin };
}

/** A fly with backspin toward `yaw` whose exit speed is solved so it crosses the outfield wall at `height`, and the seconds it takes to get there. */
export function flyOverWall(start: THREE.Vector3, yaw: number, height: number, launch: number): { ball: BattedBall; seconds: number } {
  const reach = fenceReach(Math.sin(yaw), Math.cos(yaw));
  const spin = spinAcross(yaw, -1900);
  let low = 10;
  let high = 70;
  for (let pass = 0; pass < PASSES; pass++) {
    const middle = (low + high) / 2;
    if ((passing(start, { velocity: along(yaw, launch, middle), spin }, reach)?.height ?? -1) < height) low = middle;
    else high = middle;
  }
  const ball = { velocity: along(yaw, launch, high), spin };
  return { ball, seconds: passing(start, ball, reach)?.seconds ?? 0 };
}
