/** A sloped surface in world space that is not a box, such as a garage ramp: a rectangle that rises along its axis. */
export interface Slope {
  x: number;
  z: number;
  /** Unit direction, on the ground, of the way up. */
  ax: number;
  az: number;
  halfLength: number;
  halfWidth: number;
  /** World heights at the low and the high end. */
  bottom: number;
  top: number;
}
