import type { HitKind } from '../ballpark/HitResult.js';

/** How good a batted ball looks to a scout. */
export const HIT_QUALITY: Record<HitKind, number> = { homeRun: 1, line: 0.8, fly: 0.5, ground: 0.4, foul: 0 };

/** How a fielding rep's ruling looks to a scout. */
export const FIELDING_QUALITY: Record<string, number> = { OUT: 1, SAFE: 0.3 };

/** How a pitching rep's ruling looks to a scout; walks, hits and home runs count for nothing. */
export const PITCHING_QUALITY: Record<string, number> = { STRIKEOUT: 1, OUT: 0.8 };
