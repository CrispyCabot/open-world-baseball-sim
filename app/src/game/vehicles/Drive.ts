/** Throttle and steer in -1..1 (steer right is positive), handbrake and boost on or off. */
export interface Drive {
  throttle: number;
  steer: number;
  handbrake: boolean;
  boost: boolean;
}
