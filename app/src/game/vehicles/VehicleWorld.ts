import type { Vehicle } from './Vehicle.js';

/** What a driven vehicle needs from the world around it. */
export interface VehicleWorld {
  blocked(vehicle: Vehicle): boolean;
  ground(x: number, z: number, y: number): number;
}
