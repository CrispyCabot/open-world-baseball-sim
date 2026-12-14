import type { BodyPart } from './BodyPart.js';
import type { TrailerSpec } from './TrailerSpec.js';
import type { Tuning } from './Tuning.js';
import type { VehicleModelName } from './vehicleModelNames.js';

export type VehicleKind = 'sedan' | 'suv' | 'pickup' | 'boxTruck' | 'bus' | 'semi' | 'semiTrailer' | 'towTruck' | 'starter' | 'superCar' | 'dealerCar' | 'police';

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  /** The model drawn for the body; parts stay the box envelope that crashes, kits and lights are placed on. */
  model: VehicleModelName;
  length: number;
  width: number;
  wheelRadius: number;
  frontAxle: number;
  rearAxles: number[];
  parts: BodyPart[];
  colors: string[];
  maxSpeed: number;
  acceleration: number;
  maxSteer: number;
  parkingWeight: number;
  /** Kilograms, cab only; a trailer adds its own. */
  mass: number;
  trailer?: TrailerSpec;
  /** Divides crash and blast damage; 1 when left out. */
  toughness?: number;
  /** Spoked rims with brake discs and calipers. */
  sportWheels?: boolean;
  tuning?: Tuning;
}
