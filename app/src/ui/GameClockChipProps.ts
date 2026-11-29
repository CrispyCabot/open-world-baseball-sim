import type { GameClock } from '../game/time/GameClock.js';

export interface GameClockChipProps {
  clock: GameClock;
  night: boolean;
}
