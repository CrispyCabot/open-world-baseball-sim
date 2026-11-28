export type Finish = 'paint' | 'dark' | 'chrome' | 'cargo' | 'glass' | 'headlight' | 'taillight';

/** A box of the body in vehicle space: z runs back to front, x across, y up from the ground. */
export interface BodyPart {
  z: [number, number];
  y: [number, number];
  x?: [number, number];
  finish: Finish;
}
