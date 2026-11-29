import type { GroundPoint } from '../navigation/GroundPoint.js';

/** Where officers come out of the police station, the way they face, and the curb lane spot their cars wait in. */
export interface StationSpot {
  door: GroundPoint;
  heading: number;
  curb: { x: number; z: number; heading: number };
}
