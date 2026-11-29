import type { TrainingMeter } from './TrainingMeter.js';
import type { TrainingTarget } from './TrainingTarget.js';

/** What the training panel shows for a mini game in progress. */
export interface MiniGameHud {
  hint: string;
  /** The set's difficulty from the trained stat, as "Level 98: elite". */
  level: string;
  progress: string;
  feedback: string;
  meter: TrainingMeter | null;
  target: TrainingTarget | null;
}
