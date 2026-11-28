import type { BoardOption } from './BoardOption.js';

/** What the page overlay shows for the ballpark. */
export interface BallparkHud {
  board: boolean;
  options: BoardOption[];
  owned: boolean;
  practicing: boolean;
  /** Whole seconds of paid practice left, or null when practice is free or none is paid for. */
  timeLeft: number | null;
  batting: boolean;
  /** 0..1 while loading a swing, else -1. */
  power: number;
  call: string;
  callId: number;
  homeRunFeet: number | null;
  homeRunId: number;
  notice: string;
  noticeId: number;
  /** Batting practice difficulty, 1 to 100. */
  difficulty: number;
}
