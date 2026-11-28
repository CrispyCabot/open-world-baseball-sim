import type { BodyPart } from './BodyPart.js';
import type { TrailerSpec } from './TrailerSpec.js';

export type VehicleKind = 'sedan' | 'suv' | 'pickup' | 'boxTruck' | 'bus' | 'semi' | 'semiTrailer';

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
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
  trailer?: TrailerSpec;
}
