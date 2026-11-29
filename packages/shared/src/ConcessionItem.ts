import type { StadiumTier } from './stadium.js';

/** One thing a ballpark concession stand can sell. */
export interface ConcessionItem {
  name: string;
  /** What fans expect to pay at a base stand in the Major Leagues with no game on. */
  price: number;
  /** How much of a stand's passing trade wants it, next to the stand's signature at 1. */
  appeal: number;
  /** The stand level (0 is the base) needed to add it to a menu. */
  level: number;
  /** The lowest ballpark tier that sells it. */
  tier: StadiumTier;
  /** The one-off cost of the kit to add it to a stand's menu; 0 for what a stand starts with. */
  addCost: number;
  /** A stand's own dish, named on its sign: it starts on that stand's menu and never comes off. */
  signature: boolean;
}
