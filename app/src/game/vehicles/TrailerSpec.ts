import type { BodyPart } from './BodyPart.js';

/** A trailer pulled from a hitch on the cab. Its own z runs back to front with 0 at its centre. */
export interface TrailerSpec {
  length: number;
  width: number;
  hitch: number;
  kingpin: number;
  axles: number[];
  wheelRadius: number;
  mass: number;
  parts: BodyPart[];
}
