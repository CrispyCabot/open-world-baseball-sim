import type { GameClock } from '../game/time/GameClock.js';

export interface TimeAcceleratorProps {
  clock: GameClock;
  automatic: boolean;
}
