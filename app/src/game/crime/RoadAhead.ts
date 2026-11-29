/** An intersection the player could reach next: how far along the roads it is, and the one they would come from. */
export interface RoadAhead {
  node: number;
  x: number;
  z: number;
  distance: number;
  from: number;
  /** Place on the straight-on path, from 0; -1 for a side road off it. */
  step: number;
}
