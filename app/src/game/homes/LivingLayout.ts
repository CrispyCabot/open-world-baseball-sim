import type { LocalRect } from '../buildings/LocalRect.js';

/** Where the living room's furniture stands, in the building's frame, worked out once per tier from the room alone. */
export interface LivingLayout {
  kitchen: { s0: number; s1: number };
  bed: LocalRect;
  tv: { v: number };
  sofa: LocalRect;
  table: LocalRect;
  dining: LocalRect | null;
  armchair: LocalRect | null;
}
