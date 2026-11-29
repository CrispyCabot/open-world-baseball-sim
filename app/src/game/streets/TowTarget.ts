import type { Vehicle } from '../vehicles/Vehicle.js';

/** A vehicle a tow truck may take, and how to take it out of whatever holds it once it is hooked up. */
export interface TowTarget {
  vehicle: Vehicle;
  release(): void;
}
