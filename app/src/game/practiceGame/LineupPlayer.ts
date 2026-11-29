import type { PlayerStats } from '@owbs/shared';

/** One player of a season team as the game engine reads them: their ratings turned into the bots' own knobs. */
export interface LineupPlayer {
  /** Strength from Arm (throws), Speed from Speed (running and diving). */
  stats: Readonly<PlayerStats>;
  /** The fielder's range, from Fielding. */
  range: number;
  /** The bot batter's level and the Strength behind their bat speed, from Batting. */
  batting: number;
  power: number;
  /** The level a bot pitcher throws at, from Pitching. */
  pitching: number;
}
