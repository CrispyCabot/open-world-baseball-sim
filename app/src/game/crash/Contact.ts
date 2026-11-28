/** Where two rectangles overlap: the normal points from the first to the second, depth is how far they overlap. */
export interface Contact {
  nx: number;
  nz: number;
  depth: number;
  px: number;
  pz: number;
}
