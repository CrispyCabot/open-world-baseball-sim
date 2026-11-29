import type { PoiKind } from './poiKinds.js';

/** A place on the city map, in world metres, that the player can see and set a waypoint to. */
export interface PointOfInterest {
  id: string;
  kind: PoiKind;
  label: string;
  /** A second line under the label, such as a price or Owned. */
  detail?: string;
  x: number;
  z: number;
  /** Drawn with an owned badge, for properties the player has bought. */
  owned?: boolean;
  /** The floor it is on, for stacking places that share a building, top floor first. */
  floor?: number;
}
