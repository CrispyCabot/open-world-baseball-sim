import type { Controls, GameMode } from '@owbs/shared';

/** What an article may read from the game in progress, such as the player's own key bindings. */
export interface WikiContext {
  controls: Controls;
  mode: GameMode;
  touch: boolean;
}
