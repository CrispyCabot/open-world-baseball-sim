import type { BuildingRole } from './BuildingRole.js';

/** A one-off building the registry places: its role and the ground floor it needs, door face across and depth back. */
export interface LandmarkSpec {
  role: Exclude<BuildingRole, 'plain' | 'store' | 'carStore' | 'pizza' | 'mechanic'>;
  width: number;
  depth: number;
}
