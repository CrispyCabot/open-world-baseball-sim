import * as THREE from 'three';
import { difficultyLabel, trainingKnob, type TrainingKnob } from './difficulty.js';
import type { MiniGame } from './MiniGame.js';
import type { MiniGameHud } from './MiniGameHud.js';

const DURATION = 15;
const WARM_UP = 2;
/** Strides a second for the top of the gauge. */
const TOP_RATE = 4;
/** Half the width of the belt's band, as a share of the gauge. */
const BAND: TrainingKnob = [0.1, 0.055, 0.03];
/** How far off the band the pace still earns some credit. */
const SLACK: TrainingKnob = [0.13, 0.07, 0.03];
/** The belt's pace at the start of the set and at the end. */
const START_PACE: TrainingKnob = [0.25, 0.35, 0.5];
const TOP_PACE: TrainingKnob = [0.6, 0.85, 0.97];
/** How far the belt surges above and below its climb, once every SURGE_PERIOD seconds. */
const SURGE: TrainingKnob = [0, 0.05, 0.1];
const SURGE_PERIOD = 4;
const FLAT_OUT = 0.97;
const SLOWEST = 2;
const FASTEST = 10;

/** Each click is a stride: keep your pace inside the belt's band while the belt climbs and surges. */
export class Treadmill implements MiniGame {
  private clock = 0;
  private pace = 0;
  private rate = 0;
  private lastStride = -Infinity;
  private credit = 0;
  private readonly band: number;
  private readonly slack: number;
  private readonly start: number;
  private readonly top: number;
  private readonly surge: number;

  /** level is the Speed being trained, which sets how hard the set is. */
  constructor(private readonly level: number) {
    this.band = trainingKnob(BAND, level);
    this.slack = trainingKnob(SLACK, level);
    this.start = trainingKnob(START_PACE, level);
    this.top = trainingKnob(TOP_PACE, level);
    this.surge = trainingKnob(SURGE, level);
  }

  get done(): boolean {
    return this.clock >= DURATION;
  }

  get score(): number {
    return Math.min(1, this.credit / (DURATION - WARM_UP));
  }

  get pose(): number {
    return THREE.MathUtils.lerp(SLOWEST, FASTEST, this.pace);
  }

  private get belt(): number {
    const climb = THREE.MathUtils.lerp(this.start, this.top, THREE.MathUtils.clamp(this.clock / DURATION, 0, 1));
    const surge = this.clock < WARM_UP ? 0 : this.surge * Math.sin((2 * Math.PI * (this.clock - WARM_UP)) / SURGE_PERIOD);
    return Math.min(FLAT_OUT, climb + surge);
  }

  update(dt: number, press: boolean) {
    if (this.done) return;
    this.clock += dt;
    if (press) {
      const now = Math.min(TOP_RATE * 1.5, 1 / Math.max(1e-3, this.clock - this.lastStride));
      this.rate += (now - this.rate) * 0.4;
      this.lastStride = this.clock;
    }
    const rate = Math.min(this.rate, 1 / Math.max(1e-3, this.clock - this.lastStride));
    this.pace += (THREE.MathUtils.clamp(rate / TOP_RATE, 0, 1) - this.pace) * Math.min(1, dt * 6);
    if (this.clock < WARM_UP) return;
    const off = Math.abs(this.pace - this.belt);
    this.credit += (off <= this.band ? 1 : Math.max(0, 1 - (off - this.band) / this.slack)) * dt;
  }

  private feedback(): string {
    if (this.clock < WARM_UP) return 'Get up to speed';
    const off = this.pace - this.belt;
    return Math.abs(off) <= this.band ? 'On pace' : off < 0 ? 'Faster!' : 'Ease off';
  }

  hud(): MiniGameHud {
    return {
      hint: 'Click to stride. Keep the marker in the green band as the belt speeds up.',
      level: difficultyLabel(this.level),
      progress: `${Math.max(0, Math.ceil(DURATION - this.clock))} s left`,
      feedback: this.feedback(),
      meter: { vertical: false, value: this.pace, band: [this.belt - this.band, this.belt + this.band] },
      target: null,
    };
  }
}
