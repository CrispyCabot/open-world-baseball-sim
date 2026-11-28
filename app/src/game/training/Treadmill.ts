import * as THREE from 'three';
import type { MiniGame } from './MiniGame.js';
import type { MiniGameHud } from './MiniGameHud.js';

const DURATION = 15;
const WARM_UP = 2;
/** Strides a second for the top of the gauge. */
const TOP_RATE = 4;
const BAND = 0.08;
const SLOWEST = 2;
const FASTEST = 10;

/** Each click is a stride: keep your pace inside the belt's band while the belt speeds up. */
export class Treadmill implements MiniGame {
  private clock = 0;
  private pace = 0;
  private rate = 0;
  private lastStride = -Infinity;
  private credit = 0;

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
    return THREE.MathUtils.lerp(0.3, 0.8, THREE.MathUtils.clamp(this.clock / DURATION, 0, 1));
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
    this.credit += (off <= BAND ? 1 : Math.max(0, 1 - (off - BAND) / 0.12)) * dt;
  }

  private feedback(): string {
    if (this.clock < WARM_UP) return 'Get up to speed';
    const off = this.pace - this.belt;
    return Math.abs(off) <= BAND ? 'On pace' : off < 0 ? 'Faster!' : 'Ease off';
  }

  hud(): MiniGameHud {
    return {
      hint: 'Click to stride. Keep the marker in the green band as the belt speeds up.',
      progress: `${Math.max(0, Math.ceil(DURATION - this.clock))} s left`,
      feedback: this.feedback(),
      meter: { vertical: false, value: this.pace, band: [this.belt - BAND, this.belt + BAND] },
      target: null,
    };
  }
}
