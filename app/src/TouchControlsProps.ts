import type { Input } from './game/Input.js';

export interface TouchControlsProps {
  input: Input;
  batting: boolean;
  /** Driving something with a boost, so the Run button becomes a held Boost button. */
  boost: boolean;
  /** On foot where jump and dive work: Jump and Dive. */
  leaps: boolean;
  /** Behind the wheel: Brake, held. */
  driving: boolean;
  /** Behind the wheel with the headlights on, so the Lights toggle shows as active. */
  headlights: boolean;
  /** Fielding practice with the ball in hand: Throw, held for power. */
  throwing: boolean;
  /** An automatic throw is waiting: a tap on a fielder throws to them, so there is no Throw button. */
  picking: boolean;
  /** On the mound in pitching practice: Pitch, held to load and let go to throw. */
  pitching: boolean;
  /** On the bases in a practice game play: Advance and Back. */
  running: boolean;
  /** Something can be stolen here: Steal. */
  steal: boolean;
  /** The gun is out: Shoot, along the camera. */
  shoot: boolean;
}
