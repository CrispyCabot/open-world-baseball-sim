/** A rectangle on the ground: center, half extents across (hx) and along (hz) its heading. */
export interface Rect {
  x: number;
  z: number;
  hx: number;
  hz: number;
  heading: number;
}
