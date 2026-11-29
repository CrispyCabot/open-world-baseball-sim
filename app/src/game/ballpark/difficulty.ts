import { MAX_DIFFICULTY, MIN_DIFFICULTY } from '@owbs/shared';
import * as THREE from 'three';
import { BALL_RADIUS } from './flight.js';
import type { PitchPlan } from './PitchPlan.js';
import type { PitchKind } from './PitchSpec.js';
import { ZONE } from './zone.js';

const lerp = THREE.MathUtils.lerp;

/** 0 at the easiest difficulty, 1 at the hardest; every drill's difficulty reads the same scale. */
export function difficultyLevel(difficulty: number): number {
  return THREE.MathUtils.clamp((difficulty - MIN_DIFFICULTY) / (MAX_DIFFICULTY - MIN_DIFFICULTY), 0, 1);
}

export function fastballSpeed(difficulty: number): number {
  return lerp(24, 42, difficultyLevel(difficulty));
}

/** Seconds for a held swing's power to rise from nothing to full, or fall back; faster pitching needs a quicker load. */
export function chargeTime(difficulty: number): number {
  return lerp(0.58, 0.2, difficultyLevel(difficulty));
}

const BAT_SCALES: [number, number][] = [
  [25, 2],
  [50, 1.7],
  [75, 1.35],
];

/** How much bigger than a regular bat the batter swings: the top quarter of difficulty is a regular bat. */
export function batScale(difficulty: number): number {
  return BAT_SCALES.find(([upTo]) => difficulty <= upTo)?.[1] ?? 1;
}

function gaussian(): number {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

function pick<T extends string>(weights: Record<T, number>): T {
  const entries = Object.entries(weights) as [T, number][];
  let roll = Math.random() * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  const last = entries[entries.length - 1];
  return last ? last[0] : (Object.keys(weights)[0] as T);
}

/** The pitcher's choice: easy pitching is fastballs down the middle, hard pitching mixes pitches, works the corners and wastes some. */
export function planPitch(difficulty: number): PitchPlan {
  const t = difficultyLevel(difficulty);
  const kind = pick<PitchKind>({ fastball: 1, sinker: 0, curveball: 0.02 + 0.5 * t, slider: 0, changeup: 0.02 + 0.4 * t });
  const middle = new THREE.Vector2((ZONE.left + ZONE.right) / 2, (ZONE.bottom + ZONE.top) / 2);
  const command = lerp(0.03, 0.025, t);
  const approach = pick({ middle: 1 - 0.9 * t, edge: 0.55 * t, chase: 0.35 * t });
  const target = middle.clone();
  const offSpeed = kind !== 'fastball';

  if (approach === 'middle') {
    const spread = lerp(0.03, 0.1, t);
    target.x += gaussian() * spread;
    target.y += gaussian() * spread;
  } else if (approach === 'edge') {
    const side = Math.random() < 0.5 ? -1 : 1;
    const height = offSpeed ? ZONE.bottom : Math.random() < 0.5 ? ZONE.bottom : ZONE.top;
    if (Math.random() < 0.5) {
      target.x = side * ZONE.right;
      target.y = lerp(ZONE.bottom, ZONE.top, offSpeed ? Math.random() * 0.5 : Math.random());
    } else {
      target.x = lerp(ZONE.left, ZONE.right, Math.random());
      target.y = height;
    }
  } else {
    const off = BALL_RADIUS + 0.06 + Math.random() * (offSpeed ? 0.3 : 0.18);
    if (offSpeed || Math.random() < 0.5) {
      target.y = ZONE.bottom - off;
      target.x = lerp(ZONE.left, ZONE.right, Math.random());
    } else {
      target.x = Math.random() < 0.5 ? ZONE.left - off : ZONE.right + off;
      target.y = lerp(ZONE.bottom, ZONE.top, Math.random());
    }
  }
  target.x += gaussian() * command;
  target.y += gaussian() * command;
  target.y = Math.max(0.2, target.y);
  return { kind, fastball: fastballSpeed(difficulty) + gaussian() * 0.4, target };
}
