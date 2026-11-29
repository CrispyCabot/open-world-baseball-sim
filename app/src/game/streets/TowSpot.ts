/** A clear point on a stuck tow truck's way out to move it to, and the waypoint to drive on to from there. */
export interface TowSpot {
  x: number;
  z: number;
  heading: number;
  next: number;
}
