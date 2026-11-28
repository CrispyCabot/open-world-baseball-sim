import type { Plot } from '@owbs/shared';

/** One plot a tier needs, as the management screen lists it. */
export interface PlotRow {
  id: Plot;
  name: string;
  price: number;
  owned: boolean;
  where: string;
}
