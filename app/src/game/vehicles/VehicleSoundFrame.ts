import type { Pilot } from '../crash/Pilot.js';
import type { Drive } from './Drive.js';
import type { Vehicle } from './Vehicle.js';

/** What the vehicle sounds need each frame. */
export interface VehicleSoundFrame {
  driving: Vehicle | null;
  control: Drive;
  /** Where the ears are. */
  x: number;
  z: number;
  everyone: readonly Vehicle[];
  /** Police cars on the chase, whose sirens wail. */
  sirens: readonly Pilot[];
}
