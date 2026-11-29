import type { ConcessionAction } from '../game/ballpark/concessions/ConcessionAction.js';
import type { ConcessionView } from '../game/ballpark/concessions/ConcessionView.js';

/** What a concession stand's screen needs from the app. */
export interface ConcessionPanelProps {
  view: ConcessionView;
  note: string;
  onAction: (action: ConcessionAction) => void;
  onClose: () => void;
}
