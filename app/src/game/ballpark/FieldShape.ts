/** The walls round the field of play and the size of the infield, in metres from home plate. Infinity leaves a wall out. */
export interface FieldShape {
  /** To the outfield fence in straight-away center field. */
  center: number;
  /** Down each foul line to the pole; the foul territory wall past the pole keeps this distance. */
  lines: number;
  /** Side walls running straight out from behind home, this far either side of it. */
  sideWall: number;
  /** Side walls running alongside each foul line, this far off it. */
  foulWidth: number;
  /** The base path; the mound, the infield's dirt and the fielders' spots scale with it from a regulation 90 ft. */
  bases: number;
  /** Distances down the foul lines where the foul territory walls leave a walk-through opening on both sides, out to the stands. */
  openings?: readonly number[];
}
