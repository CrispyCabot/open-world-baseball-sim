import type { TrainingMeter } from './TrainingMeter.js';
import type { TrainingTarget } from './TrainingTarget.js';

/** What the training panel shows for a mini game in progress. */
export interface MiniGameHud {
  hint: string;
  progress: string;
  feedback: string;
  meter: TrainingMeter | null;
  target: TrainingTarget | null;
}
