import type { ManagementAction } from '../game/ballpark/management/ManagementAction.js';
import type { ManagementView } from '../game/ballpark/management/ManagementView.js';
import type { ManageTab } from '../game/ballpark/management/ManageTab.js';

/** What the ballpark management screen needs from the app. */
export interface ManagementPanelProps {
  view: ManagementView;
  note: string;
  /** The tab it opens on. */
  tab: ManageTab;
  onAction: (action: ManagementAction) => void;
  onClose: () => void;
}
