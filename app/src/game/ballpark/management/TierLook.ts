import type { FieldLook } from '../FieldLook.js';
import type { FacilityStyle } from './FacilityStyle.js';
import type { StadiumPalette } from './StadiumPalette.js';
import type { StadiumPiece } from './StadiumPiece.js';

/** Everything that makes one stadium tier look the way it does, as data. */
export interface TierLook {
  blurb: string;
  field: FieldLook;
  /** Half the distance between the side fences; wider once both neighbouring plots are in the park. */
  fieldHalfWidth: number;
  palette: StadiumPalette;
  pieces: StadiumPiece[];
  facilities: FacilityStyle;
  /** Light tower spots in field space, used once the lights are bought. */
  towers: [number, number][];
  /** Where the dugouts sit off each foul line: along the line from home, and out from it. */
  dugout: { from: number; to: number; out: number; depth: number };
}
