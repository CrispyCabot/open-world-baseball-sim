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
}
