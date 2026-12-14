export const FINISHES = ['paint', 'dark', 'chrome', 'cargo', 'glass', 'headlight', 'taillight', 'glow'] as const;

export type Finish = (typeof FINISHES)[number];

/** A box of the body in vehicle space: z runs back to front, x across, y up from the ground. */
export interface BodyPart {
  z: [number, number];
  y: [number, number];
  x?: [number, number];
  /** The top face's span when it differs from the bottom's, so the box slopes into a wedge or tapers in. */
  topZ?: [number, number];
  topX?: [number, number];
  /** Overrides the finish's own colour, for paint, dark, chrome, glass and glow parts. */
  color?: string;
  finish: Finish;
}
