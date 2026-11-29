import type { Appearance } from '@owbs/shared';

/** What the barber's editor needs from the app: the saved look, the money to spend and where to send changes. */
export interface BarberPanelProps {
  title: string;
  money: number;
  saved: Appearance;
  note: string;
  onPreview: (look: Appearance) => void;
  onBuy: (look: Appearance) => void;
  onClose: () => void;
}
