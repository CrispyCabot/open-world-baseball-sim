import type { PitchPlan } from '../PitchPlan.js';
import type { PlayState } from './PlayState.js';

/** Picks the next pitch: a bot now, the player later. */
export interface PitcherController {
  plan(play: PlayState): PitchPlan;
}
