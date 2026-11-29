import type { Game } from '../game/Game.js';

/** What the full-screen city map needs from the app. */
export interface WorldMapScreenProps {
  game: Game;
  touch: boolean;
  /** The key that opens and closes the map, as a person would name it. */
  mapKey: string;
  onClose: () => void;
}
