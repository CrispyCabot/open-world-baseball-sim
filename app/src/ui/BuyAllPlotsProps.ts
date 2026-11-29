import type { PlotSale } from '../game/ballpark/management/PlotSale.js';

export interface BuyAllPlotsProps {
  sale: () => PlotSale;
  onBuy: () => string;
}
