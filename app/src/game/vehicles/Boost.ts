/** A boost that drains a meter while held and refills it while let go. */
export interface Boost {
  maxSpeed: number;
  acceleration: number;
  /** Seconds a full meter lasts. */
  seconds: number;
  /** Seconds an empty meter takes to fill. */
  recharge: number;
  /** The right-hand exhaust tip in vehicle space, [x, y, z]; the left one mirrors it. */
  exhaust: [number, number, number];
}
