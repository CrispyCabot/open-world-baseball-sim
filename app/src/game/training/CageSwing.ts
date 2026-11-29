import * as THREE from 'three';
import { difficultyLabel, trainingKnob, type TrainingKnob } from './difficulty.js';
import type { MiniGame } from './MiniGame.js';
import type { MiniGameHud } from './MiniGameHud.js';

const PITCHES = 8;
const BETWEEN = 0.9;
/** Seconds from the machine to the plate on the first pitch and the last. */
const FIRST_TRAVEL: TrainingKnob = [1.4, 1.15, 0.65];
const LAST_TRAVEL: TrainingKnob = [1, 0.8, 0.4];
const LATE = 0.25;
/** Seconds off the ring closing at which a swing's timing counts for nothing. */
const TIMING: TrainingKnob = [0.28, 0.2, 0.045];
/** The ball's radius in the zone, so how close the bat has to be. */
const BALL: TrainingKnob = [0.13, 0.11, 0.05];
const AIM_RATE = 0.004;
const SWING_TIME = 0.3;

/**
 * A pitching machine feeds a ball to a spot: move the bat over the spot and click as the closing ring meets the
 * ball. Contact quality is timing times aim; a bigger bat (more Contact) is more forgiving on aim.
 */
export class CageSwing implements MiniGame {
  private clock = 0;
  private pitch = 0;
  private startAt = BETWEEN;
  private readonly spot = new THREE.Vector2();
  private readonly aim = new THREE.Vector2();
  private swungAt: number | null = null;
  private total = 0;
  private feedback = '';
  private resolved = false;
  /** How the last swing went, 0 to 1, so the ball can fly off the bat; null before it is decided. */
  quality: number | null = null;
  private readonly first: number;
  private readonly last: number;
  private readonly timing: number;
  private readonly ball: number;

  /** level is the Contact being trained, which sets how hard the set is; a bigger bat still forgives more on aim. */
  constructor(
    private readonly batRadius: number,
    private readonly level: number,
  ) {
    this.first = trainingKnob(FIRST_TRAVEL, level);
    this.last = trainingKnob(LAST_TRAVEL, level);
    this.timing = trainingKnob(TIMING, level);
    this.ball = trainingKnob(BALL, level);
    this.newSpot();
  }

  get done(): boolean {
    return this.pitch >= PITCHES;
  }

  get score(): number {
    return this.total / PITCHES;
  }

  get pose(): number {
    return this.swungAt === null ? 0 : Math.min(1, (this.clock - this.swungAt) / SWING_TIME);
  }

  private get travel(): number {
    return THREE.MathUtils.lerp(this.first, this.last, this.pitch / (PITCHES - 1));
  }

  /** How far the current pitch is from the machine to the plate, 0 to 1 and on past it; null between pitches. */
  get flight(): number | null {
    const t = this.clock - this.startAt;
    return t < 0 || this.done ? null : t / this.travel;
  }

  private newSpot() {
    this.spot.set(THREE.MathUtils.lerp(-0.6, 0.6, Math.random()), THREE.MathUtils.lerp(-0.6, 0.6, Math.random()));
  }

  update(dt: number, press: boolean, aimX: number, aimY: number) {
    if (this.done) return;
    this.clock += dt;
    this.aim.x = THREE.MathUtils.clamp(this.aim.x + aimX * AIM_RATE, -1, 1);
    this.aim.y = THREE.MathUtils.clamp(this.aim.y - aimY * AIM_RATE, -1, 1);
    const t = this.clock - this.startAt;
    if (t < 0) return;
    if (press && this.swungAt === null) {
      this.swungAt = this.clock;
      this.decide(Math.abs(t - this.travel));
    }
    if (!this.resolved && t > this.travel + LATE) this.decide(Infinity);
    if (this.resolved && t > this.travel + LATE + 0.4) this.next();
  }

  private decide(timingOff: number) {
    if (this.resolved) return;
    this.resolved = true;
    const timing = Math.max(0, 1 - timingOff / this.timing);
    const off = this.aim.distanceTo(this.spot);
    const reach = this.batRadius + this.ball;
    const aim = off <= reach ? 1 - (0.4 * off) / reach : Math.max(0, 1 - (off - reach) / reach);
    const quality = this.swungAt === null ? 0 : timing * aim;
    this.quality = quality;
    this.total += quality;
    this.feedback =
      this.swungAt === null ? 'Taken' : quality > 0.75 ? 'Barrelled!' : quality > 0.4 ? 'Solid contact' : quality > 0.1 ? 'Foul tip' : 'Swing and a miss';
  }

  private next() {
    this.pitch++;
    this.startAt = this.clock + BETWEEN;
    this.swungAt = null;
    this.resolved = false;
    this.quality = null;
    this.newSpot();
  }

  hud(): MiniGameHud {
    const t = this.clock - this.startAt;
    const closing = t < 0 ? 1 : THREE.MathUtils.clamp(1 - t / this.travel, 0, 1);
    return {
      hint: 'Move the bat over the ball and click as the ring closes on it.',
      level: difficultyLabel(this.level),
      progress: `Pitch ${Math.min(PITCHES, this.pitch + 1)} of ${PITCHES}`,
      feedback: this.feedback,
      meter: null,
      target: {
        x: this.spot.x,
        y: this.spot.y,
        radius: this.ball,
        ring: t < 0 ? 0 : this.ball * (1 + 3 * closing),
        aimX: this.aim.x,
        aimY: this.aim.y,
        aimRadius: this.batRadius,
      },
    };
  }
}
