import { DAY_SECONDS } from '@owbs/shared';
import type * as THREE from 'three';
import { SUNRISE } from './GameClock.js';

const PEAK = 0.85;
const TILT = 0.5;
const LIT = 0.05;
const DARK = -0.15;

/** Where the sun is at a time of day: up in the east (+x) at sunrise, high to the south (+z) at noon, down in the west at sunset. */
export function sunDirection(secondsOfDay: number, out: THREE.Vector3): THREE.Vector3 {
  const angle = ((secondsOfDay - SUNRISE) / DAY_SECONDS) * Math.PI * 2;
  return out.set(Math.cos(angle), Math.sin(angle) * PEAK, TILT).normalize();
}

/** How dark it is from the sun's height (its direction's y): 0 in daylight, 1 once night lights are fully on. */
export function darkness(elevation: number): number {
  return Math.min(1, Math.max(0, (LIT - elevation) / (LIT - DARK)));
}
