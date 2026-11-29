import type { Drive } from '../vehicles/Drive.js';
import type { Vehicle } from '../vehicles/Vehicle.js';

/** A vehicle a bot drives, with the controls it picked for this frame. */
export interface Pilot {
  vehicle: Vehicle;
  control: Drive;
}
