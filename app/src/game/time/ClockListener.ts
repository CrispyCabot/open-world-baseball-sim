import type { GameClock } from './GameClock.js';

/** Called once a frame while the game runs, with the game seconds that passed (0 while time is stopped). */
export type ClockListener = (gameDt: number, clock: GameClock) => void;
