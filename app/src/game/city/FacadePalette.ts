/** The colours one facade is painted in. */
export interface FacadePalette {
  wall: string;
  frame: string;
  /** Sills, lintels and cornices. */
  trim: string;
  /** Glass at the bottom and top of a pane, which reflects more sky higher up. */
  glass: readonly [string, string];
  /** Opaque panels between floors of a curtain wall. */
  spandrel?: string;
}
