import type { Plot } from '@owbs/shared';
import type { CityBuilding } from '../CityBuilding.js';
import type { BuildingRole } from './BuildingRole.js';

/** A city building with its place in the registry: what it is for and how many floors it has inside. */
export interface BuildingRecord {
  id: string;
  building: CityBuilding;
  role: BuildingRole;
  /** 0 for a plain building nobody can enter. */
  floors: number;
  /**
   * True when it can be a store, a home or a one-off building: off the ballpark lot and the ground the stadium grows into,
   * or, in a seeded city, on a ballpark plot.
   */
  usable: boolean;
  /** The ballpark plot it stands on, or null; whatever stands on a plot is torn down when the park grows into it. */
  plot: Plot | null;
  /** Seeds everything inside, from the id. */
  seed: number;
}
