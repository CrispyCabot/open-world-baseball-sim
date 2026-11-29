import type { StadiumTier } from '@owbs/shared';
import type { NextGameView } from './NextGameView.js';
import type { RosterRow } from './RosterRow.js';
import type { ScheduleRow } from './ScheduleRow.js';
import type { StandingRow } from './StandingRow.js';

/** Everything the Team screen shows. */
export interface TeamView {
  name: string;
  money: number;
  roster: RosterRow[];
  /** The tier a new season would be played at, and its name. */
  tier: StadiumTier;
  tierName: string;
  /** The tier of the season under way or last played, or null before the first. */
  seasonTier: string | null;
  standings: StandingRow[];
  schedule: ScheduleRow[];
  next: NextGameView | null;
  /** True while a game of yours is being simulated or played, so nothing else can start. */
  busy: boolean;
  /** What is going on with the season right now, in a line. */
  status: string;
  /** True when a new season can start: none yet, or the last one is over. */
  canStart: boolean;
  /** Tier names whose championship your team has won. */
  championships: string[];
  /** The champion of the season shown, once there is one. */
  champion: string | null;
  /** Standard holds the next ballpark tier back until this tier's championship is won. */
  upgradeNote: string;
  /** True when the screen was opened from the executive offices, where Play waits for you to walk into the ballpark. */
  office: boolean;
  /** Whether the next game is played every pitch, or only the plays you are in. */
  entire: boolean;
  /** The team's momentum, -100 to 100, and the part of it a championship left behind. */
  momentum: number;
  glow: number;
}
