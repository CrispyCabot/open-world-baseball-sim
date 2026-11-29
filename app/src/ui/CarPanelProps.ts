import type { CarLook } from '@owbs/shared';

/** What the mechanic's customization editor needs: the car's saved look, the money to spend and where to send changes. */
export interface CarPanelProps {
  title: string;
  name: string;
  money: number;
  saved: CarLook;
  owner: boolean;
  /** The car's own wheels are the spoked sport kind. */
  sport: boolean;
  note: string;
  onPreview: (look: CarLook) => void;
  onBuy: (look: CarLook) => void;
  onClose: () => void;
}
