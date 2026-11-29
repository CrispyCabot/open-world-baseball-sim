import type { Vehicle } from '../vehicles/Vehicle.js';

/** Where the police believe the player is and how they are moving; vehicle is the car they drive, or null on foot. */
export interface PoliceTarget {
  x: number;
  /** Height of the feet or the car, which tells a garage level from the one under it. */
  y: number;
  z: number;
  vx: number;
  vz: number;
  vehicle: Vehicle | null;
  /** True when the police know where the player is right now, by sight or by a witness. */
  live: boolean;
  /** True while the player is indoors, out of the helicopter's sight. */
  hidden: boolean;
}
