import type { PointOfInterest } from './PointOfInterest.js';

/** A shown point with where its icon sits on screen, in CSS pixels; stacked when it shares a building with others. */
export interface PlacedPoint {
  point: PointOfInterest;
  x: number;
  y: number;
  stacked: boolean;
}
