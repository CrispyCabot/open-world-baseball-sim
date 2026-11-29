/** The nearest point on the road network to somewhere: on edge `edge`, `t` of the way from its a to its b. */
export interface RoadPosition {
  edge: number;
  t: number;
  x: number;
  z: number;
  distance: number;
}
