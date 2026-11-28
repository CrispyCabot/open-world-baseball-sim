import type { Input } from './game/Input.js';

export interface TouchControlsProps {
  input: Input;
  batting: boolean;
  /** Driving something with a boost, so the Run button becomes a held Boost button. */
  boost: boolean;
  /** Fielding practice: Dive while the play is on, and Throw, held for power, while the ball is in hand. */
  fielding: boolean;
  throwing: boolean;
  /** An automatic throw is waiting: a tap on a fielder throws to them, so there is no Throw button. */
  picking: boolean;
  /** On the mound in pitching practice: Pitch, held to load and let go to throw. */
  pitching: boolean;
}
