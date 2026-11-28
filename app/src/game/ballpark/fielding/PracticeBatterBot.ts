import type { Count } from '../Count.js';
import type { Pitch } from '../Pitch.js';
import { crossing } from '../pitching.js';
import type { SwingDecision } from '../SwingDecision.js';
import type { BatterController } from './BatterController.js';
import type { FieldingDrill } from './FieldingDrill.js';

/** Hits the drill's planned ball for the attempt at its difficulty, so the batted ball lands or rolls where the drill wants it. */
export class PracticeBatterBot implements BatterController {
  constructor(
    private readonly drill: FieldingDrill,
    private readonly attempt: number,
    private readonly difficulty: number,
  ) {}

  swing(_count: Count, pitch: Pitch): SwingDecision {
    return { swing: true, timing: 0, batted: this.drill.hit(this.attempt, crossing(pitch).ball, this.difficulty) };
  }
}
