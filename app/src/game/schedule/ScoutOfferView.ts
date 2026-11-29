import type { GamePosition } from '../practiceGame/GamePosition.js';

/** What the scout's offer screen shows. */
export interface ScoutOfferView {
  scout: string;
  /** The practice that caught their eye, as "fly ball practice". */
  drill: string;
  team: string;
  opponent: string;
  league: string;
  /** The scout's team's level, which their opponents match. */
  level: number;
  /** "today at 4:00 PM" or "tomorrow at 10:00 AM". */
  when: string;
  pay: number;
  /** The position the scout wants you at; the screen can change it. */
  position: GamePosition;
  /** Whether the game is played every pitch or only your plays. */
  entire: boolean;
}
