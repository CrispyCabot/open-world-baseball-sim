import type { ConcessionItemId } from '@owbs/shared';

/** One item on a stand's menu as its screen shows it. */
export interface ConcessionMenuRow {
  id: ConcessionItemId;
  name: string;
  price: number;
  /** What fans expect to pay for it right now, before they start buying less. */
  fair: number;
  /** What one costs the stand in food and packaging. */
  foodCost: number;
  /** Sales a 1x minute fans want of it at this price right now. */
  wanted: number;
  signature: boolean;
  min: number;
  max: number;
}
