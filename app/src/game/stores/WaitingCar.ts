import type { OwnedCar } from '@owbs/shared';
import type { Vehicle } from '../vehicles/Vehicle.js';

/** One of the player's cars that is wrecked or was towed away, by its place in the owned list. */
export interface WaitingCar {
  index: number;
  record: OwnedCar;
  vehicle: Vehicle;
}
