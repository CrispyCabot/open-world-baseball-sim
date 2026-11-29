import type { TeamLine } from './TeamLine.js';

/** The practice game's scoreboard as the page shows it. */
export interface PracticeGameHud {
  away: TeamLine;
  home: TeamLine;
  /** The inning of the first column on the line score, past 1 only deep into extra innings. */
  firstInning: number;
  inning: number;
  top: boolean;
  balls: number;
  strikes: number;
  outs: number;
  /** First, second and third, true when taken. */
  bases: boolean[];
  /** The position the player picked, short (SS, CF...). */
  position: string;
  /** Who is at the plate: You, or the batter's slot and position. */
  batter: string;
  entire: boolean;
  /** The last call, kept on the board while it waits for the player. */
  lastPlay: string;
  /** The final result once the game is over, else null. */
  final: string | null;
}
