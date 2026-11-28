import type { TrainingHud } from '../game/training/TrainingHud.js';

export interface TrainingPanelProps {
  hud: TrainingHud;
  touch: boolean;
  useKey: string;
}
