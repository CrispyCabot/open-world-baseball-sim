import type { StoreKind } from '@owbs/shared';
import type { SlotPlan } from '../buildings/SlotPlan.js';

/** One item showing in one wall slot, at the floor's height. */
export interface ShelfEntry {
  kind: StoreKind;
  index: number;
  slot: SlotPlan;
  y: number;
}
