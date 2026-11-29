import type { LoopOptions } from './LoopOptions.js';

/** A looping sound the caller owns: update it as often as every frame, and stop it when done. */
export interface LoopHandle {
  /** Changes only the options given; smoothed, so calling it every frame is fine. */
  set(options: LoopOptions): void;
  /** Fades out over `fade` seconds (0.25 by default); the handle is dead afterwards. */
  stop(fade?: number): void;
  /** False once stopped. */
  readonly alive: boolean;
}
