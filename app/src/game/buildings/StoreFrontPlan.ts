import type { StoreKind } from '@owbs/shared';
import type { LocalRect } from './LocalRect.js';
import type { SlotPlan } from './SlotPlan.js';

/** A store's room on one floor: its walls, the shop front facing the corridor, its counter and wall slots. */
export interface StoreFrontPlan {
  id: string;
  kind: StoreKind;
  name: string;
  floor: number;
  rect: LocalRect;
  /** +1 when the shop front is the room's high-s side, -1 when it is the low-s side. */
  facing: 1 | -1;
  slots: SlotPlan[];
  counter: { s: number; v: number };
}
