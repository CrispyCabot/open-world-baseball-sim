import type { PitchingHud } from '../game/ballpark/pitching/PitchingHud.js';

/** The pitching scoreboard and picker: what to show, and what a tap on a pitch does. */
export interface PitchingBoardProps {
  hud: PitchingHud;
  /** Touch devices tap the pitches; with a keyboard the number keys pick them. */
  touch: boolean;
  onPick: (key: number) => void;
}
