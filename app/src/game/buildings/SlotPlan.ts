/** One display spot: where an item sits in the building's frame and the local heading its front faces. */
export interface SlotPlan {
  s: number;
  v: number;
  /** Above the floor. */
  y: number;
  heading: number;
  /** For a showroom bay, the longest car that fits. */
  room?: number;
}
