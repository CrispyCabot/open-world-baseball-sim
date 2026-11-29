import type { TeamView } from '../../team/TeamView.js';
import type { FacilityRow } from './FacilityRow.js';
import type { TierRow } from './TierRow.js';

/** Everything the ballpark management screen shows. */
export interface ManagementView {
  money: number;
  tierName: string;
  tiers: TierRow[];
  facilities: FacilityRow[];
  lightsOwned: boolean;
  lightsOn: boolean;
  /** True once the auto lights upgrade switches the lights at dusk and dawn. */
  autoLights: boolean;
  /** The Team tab, or null before the ballpark and its team are owned. */
  team: TeamView | null;
}
