import { MAX_STAT, MIN_STAT } from '@owbs/shared';
import * as THREE from 'three';

/** A mini game setting at the lowest level, at NORMAL_LEVEL (the original feel) and at the top. */
export type TrainingKnob = readonly [easiest: number, normal: number, hardest: number];

/** The stat level where a set feels as it always did; lower is easier. The trained stat sets every station's difficulty. */
const NORMAL_LEVEL = 30;
/** How sharply sets get harder past NORMAL_LEVEL: steadily through the middle, hardest in the last levels. */
const STEEPNESS = 1.6;

/** How hard a set is at this stat level: 0 at the bottom, 1 at NORMAL_LEVEL and 2 at the top. */
export function trainingDifficulty(level: number): number {
  const v = THREE.MathUtils.clamp(level, MIN_STAT, MAX_STAT);
  if (v <= NORMAL_LEVEL) return (v - MIN_STAT) / (NORMAL_LEVEL - MIN_STAT);
  return 1 + ((v - NORMAL_LEVEL) / (MAX_STAT - NORMAL_LEVEL)) ** STEEPNESS;
}

/** A knob's value at this stat level, read on the one difficulty curve every training game shares. */
export function trainingKnob([easiest, normal, hardest]: TrainingKnob, level: number): number {
  const d = trainingDifficulty(level);
  return d <= 1 ? THREE.MathUtils.lerp(easiest, normal, d) : THREE.MathUtils.lerp(normal, hardest, d - 1);
}

const NAMES: [number, string][] = [
  [0.6, 'easy'],
  [1.05, 'normal'],
  [1.25, 'hard'],
  [1.5, 'very hard'],
  [1.8, 'brutal'],
];

/** The HUD's line for a set's difficulty, as "Level 98: elite". */
export function difficultyLabel(level: number): string {
  const d = trainingDifficulty(level);
  const name = NAMES.find(([upTo]) => d <= upTo)?.[1] ?? 'elite';
  return `Level ${Math.floor(level)}: ${name}`;
}
