import type { GroundPoint } from './GroundPoint.js';

/** Where it was planned from, onto the road, along it, off it at the road point nearest the destination, then the destination. */
export interface Route {
  points: GroundPoint[];
  /** Indices into points of the first and last road point; the legs before and after them are off road. */
  roadStart: number;
  roadEnd: number;
  length: number;
}
