import * as THREE from 'three';
import { difficultyLabel, trainingKnob, type TrainingKnob } from './difficulty.js';
import type { MiniGame } from './MiniGame.js';
import type { MiniGameHud } from './MiniGameHud.js';

const REPS = 8;
/** Seconds for the needle to cross the gauge once. */
const SWEEP: TrainingKnob = [1.1, 0.75, 0.5];
/** The green band's width as a share of the gauge on the first rep. */
const BAND: TrainingKnob = [0.24, 0.16, 0.1];
/** A press's score at the band's edge; dead centre is always 1. */
const EDGE: TrainingKnob = [0.8, 0.65, 0.45];
/** How far outside the band a press still counts for something. */
const SLACK: TrainingKnob = [0.2, 0.13, 0.06];
/** Share of the band lost each rep. */
const NARROWING = 0.06;
const REP_TIME = 0.8;

/** Press when the needle is in the green: each rep's band moves, narrows and the needle quickens as the set goes on. */
export class BenchPress implements MiniGame {
  private clock = 0;
  private rep = 0;
  private total = 0;
  private needle = 0;
  private centre = 0.7;
  private liftAt: number | null = null;
  private liftTo = 1;
  private feedback = '';
  private readonly sweep: number;
  private readonly band: number;
  private readonly edge: number;
  private readonly slack: number;

  /** level is the Strength being trained, which sets how hard the set is. */
  constructor(private readonly level: number) {
    this.sweep = trainingKnob(SWEEP, level);
    this.band = trainingKnob(BAND, level);
    this.edge = trainingKnob(EDGE, level);
    this.slack = trainingKnob(SLACK, level);
    this.newBand();
  }

  get done(): boolean {
    return this.rep >= REPS && this.liftAt === null;
  }

  get score(): number {
    return this.total / REPS;
  }

  /** Reps pressed so far this set. */
  get reps(): number {
    return this.rep;
  }

  /** True while a rep's bar is on its way up and back down. */
  get lifting(): boolean {
    return this.liftAt !== null;
  }

  get pose(): number {
    if (this.liftAt === null) return 0.04 * Math.sin(this.clock * 9);
    return this.liftTo * Math.sin((Math.PI * (this.clock - this.liftAt)) / REP_TIME);
  }

  private get half(): number {
    return (this.band * (1 - NARROWING * this.rep)) / 2;
  }

  private newBand() {
    this.centre = THREE.MathUtils.lerp(0.45, 0.85, Math.random());
  }

  update(dt: number, press: boolean) {
    this.clock += dt;
    if (this.liftAt !== null) {
      if (this.clock - this.liftAt < REP_TIME) return;
      this.liftAt = null;
      if (this.rep < REPS) this.newBand();
      return;
    }
    if (this.rep >= REPS) return;
    const period = this.sweep * (1 - 0.04 * this.rep);
    const cycle = (this.clock / period) % 2;
    this.needle = cycle <= 1 ? cycle : 2 - cycle;
    if (!press) return;
    const off = Math.abs(this.needle - this.centre);
    const half = this.half;
    const accuracy = off <= half ? 1 - ((1 - this.edge) * off) / half : Math.max(0, 0.5 * this.edge * (1 - (off - half) / this.slack));
    this.total += accuracy;
    this.feedback = accuracy > 0.85 ? 'Strong rep' : off <= half ? 'Good rep' : accuracy > 0 ? 'Shaky rep' : 'Missed it';
    this.liftTo = THREE.MathUtils.lerp(0.35, 1, accuracy);
    this.liftAt = this.clock;
    this.rep++;
  }

  hud(): MiniGameHud {
    return {
      hint: 'Click when the needle is in the green band to press the bar.',
      level: difficultyLabel(this.level),
      progress: `Rep ${Math.min(REPS, this.rep + 1)} of ${REPS}`,
      feedback: this.feedback,
      meter: { vertical: true, value: this.needle, band: [this.centre - this.half, this.centre + this.half] },
      target: null,
    };
  }
}
