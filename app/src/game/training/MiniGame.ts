import type { MiniGameHud } from './MiniGameHud.js';

/** One set at a training station. press is a fresh click or tap this frame; aim is screen movement (right and down). */
export interface MiniGame {
  update(dt: number, press: boolean, aimX: number, aimY: number): void;
  readonly done: boolean;
  /** 0 to 1, how well the set went; final once done. */
  readonly score: number;
  /** Bench: bar lift 0 to 1. Treadmill: running speed in m/s. Cage: swing progress 0 to 1, or 0 before a swing. */
  readonly pose: number;
  hud(): MiniGameHud;
}
