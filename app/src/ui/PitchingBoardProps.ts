import type { ReactNode } from 'react';
import type { PitchingHud } from '../game/ballpark/pitching/PitchingHud.js';

/** The pitching scoreboard and picker: what to show, and what a tap on a pitch does. */
export interface PitchingBoardProps {
  /** The count and picker, or null when only a board passed in shows. */
  hud: PitchingHud | null;
  /** Shown in place of the pitching practice board, as the practice game's scoreboard is. */
  board?: ReactNode;
  /** Touch devices tap the pitches; with a keyboard the number keys pick them. */
  touch: boolean;
  onPick: (key: number) => void;
}
