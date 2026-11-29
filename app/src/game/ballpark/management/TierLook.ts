import type { Area } from '../../Area.js';
import type { FieldLook } from '../FieldLook.js';
import type { FieldShape } from '../FieldShape.js';
import type { BullpenSpot } from './BullpenSpot.js';
import type { BullpenStyle } from './BullpenStyle.js';
import type { DugoutStyle } from './DugoutStyle.js';
import type { FacilityStyle } from './FacilityStyle.js';
import type { LightTowerStyle } from './LightTowerStyle.js';
import type { StadiumPalette } from './StadiumPalette.js';
import type { StadiumPiece } from './StadiumPiece.js';

/** Everything that makes one stadium tier look the way it does, as data. */
export interface TierLook {
  blurb: string;
  field: FieldLook;
  /** The walls of the field of play; deeper and wider once the park has grown into its plots. */
  shape: FieldShape;
  palette: StadiumPalette;
  pieces: StadiumPiece[];
  facilities: FacilityStyle;
  /** Light tower spots in field space, used once the lights are bought. */
  towers: [number, number][];
  lights: LightTowerStyle;
  /** Where the facilities that are their own buildings stand, in field space. */
  spots: { weightRoom: Area; battingCages: Area; executiveOffices: Area; bullpen: BullpenSpot };
  /** Where the dugouts sit off each foul line on a regulation infield: along the line from home, and out from it; both scale with the infield. */
  dugout: { from: number; to: number; out: number; depth: number };
  dugoutStyle: DugoutStyle;
  bullpenStyle: BullpenStyle;
}
