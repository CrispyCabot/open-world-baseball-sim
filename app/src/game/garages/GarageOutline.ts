import type { Area } from '../Area.js';

/** What the maps draw of a garage: its footprint, the ramp lane and the painted bay lines. */
export interface GarageOutline {
  footprint: Area;
  ramp: Area;
  lines: readonly Area[];
}
