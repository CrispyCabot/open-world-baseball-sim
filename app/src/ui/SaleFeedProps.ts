import type { SaleListener } from '../game/stores/SaleListener.js';

export interface SaleFeedProps {
  listen: (listener: SaleListener) => () => void;
}
