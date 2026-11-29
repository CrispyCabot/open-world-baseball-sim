import type { ConcessionItemId } from '@owbs/shared';

/** What the concession stand screen can ask for. */
export type ConcessionAction =
  | { kind: 'price'; item: ConcessionItemId; price: number }
  | { kind: 'add'; item: ConcessionItemId }
  | { kind: 'remove'; item: ConcessionItemId }
  | { kind: 'upgrade' }
  | { kind: 'takeProfits' }
  | { kind: 'takeAll' };
