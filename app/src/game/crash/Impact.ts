import type { Vehicle } from '../vehicles/Vehicle.js';

/** One vehicle's side of a crash: where it was hit, the direction pushing into it and how hard. */
export interface Impact {
  vehicle: Vehicle;
  /** The other vehicle, or null for a building or another static box. */
  other: Vehicle | null;
  x: number;
  z: number;
  /** Height above the vehicle's ground where the bodies met. */
  y: number;
  dx: number;
  dz: number;
  /** Change in speed the impact gave this vehicle, m/s. */
  dv: number;
  /** Speed the two surfaces slid past each other, for sparks. */
  scrape: number;
}
