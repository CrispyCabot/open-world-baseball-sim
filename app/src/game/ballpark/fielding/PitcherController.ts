import type { Count } from '../Count.js';
import type { PitchPlan } from '../PitchPlan.js';

/** Picks the next pitch: a bot, or the player through PlayerPitcher. */
export interface PitcherController {
  /** The pitch to throw now, or null while the pitcher is not ready (the player is still aiming or loading). */
  plan(count: Count): PitchPlan | null;
}
