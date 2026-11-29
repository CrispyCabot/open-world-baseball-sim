import type { Stat } from '@owbs/shared';
import type { SwingSnapshot } from '../batting/SwingSnapshot.js';
import type { MiniGameHud } from './MiniGameHud.js';

/** What the page shows for training: the station in use, its set, the last result and a toast when a stat goes up. */
export interface TrainingHud {
  station: string | null;
  stat: Stat | null;
  /** The trained stat's value now, while at a station. */
  value: number;
  game: MiniGameHud | null;
  result: string;
  /** The last cage swing while at the cage, kept between sets until the next swing. */
  swing: SwingSnapshot | null;
  /** Just finished a set, so a click doesn't start the next one yet. */
  resting: boolean;
  toast: string;
  toastId: number;
}
