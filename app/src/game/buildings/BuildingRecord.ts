import type { CityBuilding } from '../CityBuilding.js';
import type { BuildingRole } from './BuildingRole.js';

/** A city building with its place in the registry: what it is for and how many floors it has inside. */
export interface BuildingRecord {
  id: string;
  building: CityBuilding;
  role: BuildingRole;
  /** 0 for a plain building nobody can enter. */
  floors: number;
  /** True when its block is free to use: not a ballpark plot, the ballpark lot or ground the stadium grows into. */
  usable: boolean;
  /** Seeds everything inside, from the id. */
  seed: number;
}
