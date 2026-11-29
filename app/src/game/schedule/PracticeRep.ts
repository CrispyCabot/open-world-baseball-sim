import type { ScoutDrill } from './ScoutDrill.js';

/** One rep of a practice or one training set, scored 0 to 1, for the scouts watching. */
export interface PracticeRep {
  drill: ScoutDrill;
  quality: number;
  /** How many reps it counts as; a training set counts as several. */
  weight: number;
}
