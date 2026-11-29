import type { ConcessionItemId } from '@owbs/shared';

/** An item a stand could add to its menu, with why it cannot yet. */
export interface ConcessionOption {
  id: ConcessionItemId;
  name: string;
  price: number;
  cost: number;
  canAdd: boolean;
  reason: string;
}
