/** How the two foul poles look at a stadium tier. */
export interface FoulPoleStyle {
  height: number;
  radius: number;
  paint: string;
  /** Width of the screen fin on the pole's fair side, or 0 for a bare pole. */
  fin: number;
  /** What tops the pole: nothing, a painted ball, a lamp that reads as lit, or a glowing beacon. */
  top: 'none' | 'ball' | 'lamp' | 'beacon';
  /** Unlit colour for the lamp, the bands and a glowing pole, or null for paint only. */
  glow: string | null;
  /** Glowing bands round the pole, evenly spaced. */
  bands: number;
}
