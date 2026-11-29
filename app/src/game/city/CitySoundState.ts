import type { Doorway } from './Doorway.js';

/** What the city's background hears each frame. */
export interface CitySoundState {
  /** Where the ears are: the player, or the vehicle they drive. */
  x: number;
  z: number;
  /** 0 by day to 1 at night, as `Daylight.darkness`. */
  darkness: number;
  /** The building the ears are in, or null outdoors. */
  doorway: Doorway | null;
  driving: boolean;
  /** A game is on at the ballpark, so its crowd stands in for the empty stands' hum. */
  gameOn: boolean;
  /** The ballpark has stands to hum, past the sandlot. */
  stands: boolean;
}
