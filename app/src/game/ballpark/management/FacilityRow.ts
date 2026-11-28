import type { Facility } from '@owbs/shared';

/** One buyable facility on the management screen. */
export interface FacilityRow {
  id: Facility;
  name: string;
  blurb: string;
  price: number;
  owned: boolean;
  canBuy: boolean;
  /** Why it cannot be bought yet, or an empty string. */
  reason: string;
}
