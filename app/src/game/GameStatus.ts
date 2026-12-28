import type { WantedStatus } from './crime/WantedStatus.js';
import type { RaceStatus } from './races/RaceStatus.js';

/** What the page shows outside the ballpark: money, the running totals and the state of the vehicle being driven. */
export interface GameStatus {
  money: number;
  homeRuns: number;
  /** 0 to 100 while driving, null on foot. */
  vehicleHealth: number | null;
  onFire: boolean;
  /** 0 to 1 while driving something with a boost, null otherwise. */
  boost: number | null;
  boosting: boolean;
  /** The pizza being delivered: what it pays now and the seconds before that reaches nothing. */
  delivery: { payout: number; secondsLeft: number } | null;
  /** True while on foot where jump and dive work, so touch shows Jump and Dive. */
  leaps: boolean;
  /** Whether the driven vehicle's headlights are on, null on foot. */
  headlights: boolean | null;
  /** True once it is dark enough for the night lights, so the toggle offers Day. */
  night: boolean;
  /** The destination being guided to and the metres left along its route, or null with none. */
  route: { label: string; metres: number } | null;
  /** The wanted level and what the police know, or null while nobody is after the player. */
  wanted: WantedStatus | null;
  /** True while the gun can be fired, for the crosshair and the touch Shoot button. */
  gunReady: boolean;
  /** True while something can be stolen right here, for the touch Steal button. */
  steal: boolean;
  /** The next booked game a few hours ahead or open now, as a line, or null. */
  gameReminder: string | null;
  /** The last Thieving level up, shown as a toast each time thievingToastId changes. */
  thievingToast: string;
  thievingToastId: number;
  /** The street race under way, or null with none. */
  race: RaceStatus | null;
}
