import type { Plot } from '@owbs/shared';

/** One plot a tier needs, as the management screen lists it. */
export interface PlotRow {
  id: Plot;
  name: string;
  price: number;
  owned: boolean;
  where: string;
  /** What the player owns on the plot, by name, which has to be sold before the park grows into it. */
  sellFirst: string[];
}
