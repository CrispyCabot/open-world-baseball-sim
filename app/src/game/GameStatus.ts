/** What the page shows outside the ballpark: money, the running totals and the state of the vehicle being driven. */
export interface GameStatus {
  money: number;
  homeRuns: number;
  /** 0 to 100 while driving, null on foot. */
  vehicleHealth: number | null;
  onFire: boolean;
}
