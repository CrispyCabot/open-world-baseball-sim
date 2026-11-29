import * as THREE from 'three';
import { difficultyLevel } from '../difficulty.js';
import type { PitchKind } from '../PitchSpec.js';

/** Each knob is [easiest, hardest] for the player pitching; a difficulty from 1 to 100 picks the point between them. */
type Knob = readonly [number, number];

export function tune(knob: Knob, difficulty: number): number {
  return THREE.MathUtils.lerp(knob[0], knob[1], difficultyLevel(difficulty));
}

/** The player's delivery. */
export const PITCHING_TUNING = {
  /** Metres the aim is knocked off the chosen spot when the button goes down. */
  offset: [0.1, 0.42] as Knob,
  /** Seconds for power to rise from nothing to full; it then falls back at the same rate, and so on while held. */
  charge: [0.9, 0.28] as Knob,
  /** Seconds past the first peak before the pitch goes by itself at whatever power the meter shows. */
  hold: [0.6, 0.12] as Knob,
  /** Spread of where the pitch really goes round the aim at full power, in metres; half that with no power. */
  scatter: [0.008, 0.03] as Knob,
};

/** The player's arm at default Strength: the fastball's speed from no power to full, and the share of full spin a soft throw keeps. */
export const ARM = { slowest: 29, fastest: 41, spinAtNoPower: 0.7 };

/** The pitch picker, by number key. */
export const PITCH_MENU: { key: number; kind: PitchKind; label: string; short: string }[] = [
  { key: 1, kind: 'fastball', label: '4-seam fastball', short: '4-Seam' },
  { key: 2, kind: 'sinker', label: 'Sinker', short: 'Sinker' },
  { key: 3, kind: 'curveball', label: 'Curveball', short: 'Curve' },
  { key: 4, kind: 'slider', label: 'Slider', short: 'Slider' },
  { key: 5, kind: 'changeup', label: 'Changeup', short: 'Change' },
];

/** The bot batter, from a free swinger with a slow bat to a patient hitter who squares the ball up. */
export const BATTER_TUNING = {
  /** Chance of swinging at a pitch read as a strike, before the count. */
  zoneSwing: [0.68, 0.78] as Knob,
  /** Chance of chasing a pitch read as just off the zone; it falls away over chaseFalloff metres. */
  chase: [0.75, 0.45] as Knob,
  chaseFalloff: [0.35, 0.14] as Knob,
  /** How much of a pitch's break fools the read of where it crosses, times the pitch's own DECEPTION. */
  misread: [0.32, 0.2] as Knob,
  /** Spread of the read of where the pitch crosses, in metres. */
  readSpread: [0.03, 0.015] as Knob,
  /** Spread of the swing's timing in seconds, and the share of a speed change the batter adjusts to. */
  timingSpread: [0.042, 0.028] as Knob,
  adjust: [0.5, 0.8] as Knob,
  /** How fast the batter's expected pitch speed follows what they have seen. */
  adapt: [0.15, 0.4] as Knob,
  /** Spread of the sweet spot round where the batter means to hit the ball, in metres. */
  aimSpread: [0.035, 0.024] as Knob,
  /** Swing load, 0 to 1. */
  power: [0.45, 0.52] as Knob,
};

/** Metres the batter aims the sweet spot under the ball's centre, which lifts it with backspin. */
export const LOFT = 0.012;

/** How much a pitch's break fools a batter: a four-seamer hardly at all, a curveball the most. */
export const DECEPTION: Record<PitchKind, number> = { fastball: 0.15, sinker: 0.35, curveball: 0.8, slider: 0.65, changeup: 0.5 };
