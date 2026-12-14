import type { BodyPart } from './BodyPart.js';
import type { VehicleModelName } from './vehicleModelNames.js';

/** A trailer pulled from a hitch on the cab. Its own z runs back to front with 0 at its center. */
export interface TrailerSpec {
  model: VehicleModelName;
  length: number;
  width: number;
  hitch: number;
  kingpin: number;
  axles: number[];
  wheelRadius: number;
  mass: number;
  parts: BodyPart[];
}
