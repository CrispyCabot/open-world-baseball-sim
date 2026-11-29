/** One solid box of a garage in its own frame, with what it is so it can be drawn: s and v as in the frame, y in world meters. */
export interface GaragePart {
  kind: 'slab' | 'parapet' | 'wall' | 'pillar' | 'core' | 'post';
  s0: number;
  s1: number;
  y0: number;
  y1: number;
  v0: number;
  v1: number;
}
