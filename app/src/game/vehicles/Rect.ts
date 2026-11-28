/** A rectangle on the ground: centre, half extents across (hx) and along (hz) its heading. */
export interface Rect {
  x: number;
  z: number;
  hx: number;
  hz: number;
  heading: number;
}
