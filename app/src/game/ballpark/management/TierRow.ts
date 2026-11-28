import type { StadiumTier } from '@owbs/shared';
import type { PlotRow } from './PlotRow.js';

/** One step of the tier ladder on the management screen. */
export interface TierRow {
  id: StadiumTier;
  name: string;
  blurb: string;
  price: number;
  status: 'built' | 'current' | 'next' | 'later';
  plots: PlotRow[];
  canBuy: boolean;
  /** Why the next tier cannot be bought yet, or an empty string. */
  reason: string;
}
