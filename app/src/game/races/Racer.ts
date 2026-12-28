import type { Vehicle } from '../vehicles/Vehicle.js';
import type { RaceDriver } from './RaceDriver.js';

/** One car in a street race. */
export interface Racer {
  vehicle: Vehicle;
  /** The rival at the wheel, or null for the player's car. */
  driver: RaceDriver | null;
  /** The checkpoint it has to pass next; the count of checkpoints once it has finished. */
  next: number;
  /** The place it finished in, or null while still racing. */
  place: number | null;
}
