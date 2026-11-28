/** The batting cage's aim: where the pitch arrives, its closing ring and the player's bat, in -1..1 of the panel (up positive), radii as fractions of its half width. */
export interface TrainingTarget {
  x: number;
  y: number;
  radius: number;
  ring: number;
  aimX: number;
  aimY: number;
  aimRadius: number;
}
