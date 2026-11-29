import type { Controls, GameMode } from '@owbs/shared';

export interface WikiPanelProps {
  /** The bindings in use, so articles name the player's own keys. */
  controls: Controls;
  mode: GameMode;
  touch: boolean;
}
