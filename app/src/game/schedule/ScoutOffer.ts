import type { ScoutedGame, StadiumTier } from '@owbs/shared';
import type { ScoutDrill } from './ScoutDrill.js';

/** A scout's offer while they walk up and wait for an answer: the game they would book, and who is asking. */
export interface ScoutOffer {
  game: Omit<ScoutedGame, 'id'>;
  scout: string;
  drill: ScoutDrill;
  tier: StadiumTier;
  level: number;
}
