import type { ManageTab } from './management/ManageTab.js';
import type { SwingSnapshot } from '../batting/SwingSnapshot.js';
import type { BoardOption } from './BoardOption.js';
import type { PracticeGameHud } from '../practiceGame/PracticeGameHud.js';
import type { PitchingHud } from './pitching/PitchingHud.js';

/** What the page overlay shows for the ballpark. */
export interface BallparkHud {
  board: boolean;
  /** The board screen's heading and the line under it. */
  boardTitle: string;
  boardNote: string;
  options: BoardOption[];
  owned: boolean;
  practicing: boolean;
  /** Whole seconds of paid practice left, or null when practice is free or none is paid for. */
  timeLeft: number | null;
  batting: boolean;
  /** The last swing in batting practice, for the snapshot panel. */
  swing: SwingSnapshot | null;
  call: string;
  callId: number;
  homeRunFeet: number | null;
  homeRunId: number;
  notice: string;
  noticeId: number;
  /** True while the ball is in hand and the throw is being aimed, so touch shows Throw. */
  throwing: boolean;
  /** True while the player runs the bases in a practice game play, so touch shows Advance and Back. */
  running: boolean;
  /** True while that throw is automatic: a click or tap on a fielder throws to them, so touch shows no Throw button. */
  autoThrow: boolean;
  /** OUT or SAFE at the end of a fielding attempt. */
  ruling: string;
  rulingId: number;
  /** The scoreboard and pitch picker while pitching practice runs, else null. */
  pitching: PitchingHud | null;
  /** The practice game's scoreboard while one is on or showing its final score, else null. */
  game: PracticeGameHud | null;
  /** Goes up each time the management screen is opened, from the board's option or the executive offices' desk. */
  manageId: number;
  /** The tab it opens on: the ballpark from the board, the team from the offices. */
  manageTab: ManageTab;
}
