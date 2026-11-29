import type { GamePosition } from './GamePosition.js';
import type { LineupPlayer } from './LineupPlayer.js';

/** A season team in a game: its name, its three-letter scoreboard name and who plays each position. */
export interface GameLineup {
  name: string;
  short: string;
  players: Readonly<Record<GamePosition, LineupPlayer>>;
}
