import type { Count } from '../Count.js';
import type { Pitch } from '../Pitch.js';
import type { SwingDecision } from '../SwingDecision.js';

/** Decides what the batter does with a thrown pitch, asked once any time before it reaches the plate. */
export interface BatterController {
  swing(count: Count, pitch: Pitch): SwingDecision;
}
