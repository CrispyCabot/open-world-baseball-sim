import type { FacadePalette } from './FacadePalette.js';
import type { FacadeStyle } from './FacadeStyle.js';

export type Side = 'north' | 'south' | 'west' | 'east';

/** What the city knows about one building when it dresses its outside. */
export interface DressPlan {
  x: number;
  z: number;
  w: number;
  d: number;
  base: number;
  height: number;
  /** The setback block on top of a tower, centered on the roof. */
  tier: { w: number; d: number } | null;
  /** Each street face, with the colour of the awning the city drew for it. */
  streets: { side: Side; awning: string | null }[];
  door: Side | null;
  style: FacadeStyle;
  palette: FacadePalette;
}
