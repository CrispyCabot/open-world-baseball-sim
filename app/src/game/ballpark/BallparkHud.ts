/** What the page overlay shows for the ballpark. */
export interface BallparkHud {
  board: boolean;
  practicing: boolean;
  batting: boolean;
  /** 0..1 while loading a swing, else -1. */
  power: number;
  call: string;
  callId: number;
  homeRunFeet: number | null;
  homeRunId: number;
}
