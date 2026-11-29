import type { TeamAction } from '../game/team/TeamAction.js';
import type { TeamView } from '../game/team/TeamView.js';

/** What the management screen's Team tab needs. */
export interface TeamPanelProps {
  view: TeamView;
  onAction: (action: TeamAction) => void;
}
