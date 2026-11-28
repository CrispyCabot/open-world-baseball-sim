import { MAX_STAT, MIN_STAT } from '@owbs/shared';

/** A perfect set on a fresh body adds this much to a stat at the bottom of the scale. */
const SET_GAIN = 4;
/** Each set in the last while multiplies the next one's gain by this. */
const TIRED = 0.65;
/** Seconds of play for one set's tiredness to wear off. */
export const RECOVER_SECONDS = 90;
const SMALLEST = 0.1;

/**
 * What one set adds to a stat: less the higher it already is, so the top takes many sets, and less for each set
 * done recently. A set that went at least half well always adds a tenth while there is room.
 */
export function setGain(value: number, score: number, recent: number): number {
  const room = Math.max(0, (MAX_STAT - value) / (MAX_STAT - MIN_STAT));
  const gain = SET_GAIN * score * room * TIRED ** recent;
  const floor = score >= 0.5 && value < MAX_STAT ? SMALLEST : 0;
  return Math.min(MAX_STAT - value, Math.max(gain, floor));
}
