import type { StoreAction } from '../game/stores/StoreAction.js';
import type { StoreView } from '../game/stores/StoreView.js';

/** What the store screen needs from the app. */
export interface StorePanelProps {
  view: StoreView;
  note: string;
  onAction: (action: StoreAction) => void;
  onClose: () => void;
}
