import type { PoiKind } from './worldmap/poiKinds.js';

/** A place the minimap marks with its map icon, kept upright and pinned to the rim while out of range. */
export interface MinimapIcon {
  x: number;
  z: number;
  kind: PoiKind;
}
