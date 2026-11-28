import type { ManagementAction } from '../game/ballpark/management/ManagementAction.js';
import type { ManagementView } from '../game/ballpark/management/ManagementView.js';

/** What the ballpark management screen needs from the app. */
export interface ManagementPanelProps {
  view: ManagementView;
  note: string;
  onAction: (action: ManagementAction) => void;
  onClose: () => void;
}
