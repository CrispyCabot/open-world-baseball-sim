import type { LandmarkSpec } from './LandmarkSpec.js';

/**
 * One-off buildings, placed in this order after the dealership, Misters Pizza and the mechanic, each in a plain building
 * off every ballpark plot. A new one goes on the end, so the ones before keep their buildings in older saves.
 */
export const LANDMARKS: readonly LandmarkSpec[] = [
  { role: 'gym', width: 9, depth: 14 },
  { role: 'cages', width: 8, depth: 16 },
  { role: 'police', width: 10, depth: 10 },
  { role: 'sketchy', width: 6, depth: 6 },
];
