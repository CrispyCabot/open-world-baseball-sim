import { z } from 'zod';
import type { ThievingProgress } from './ThievingProgress.js';

export const MIN_THIEVING_LEVEL = 1;
export const MAX_THIEVING_LEVEL = 10;

/** Total XP each Thieving level starts at, from level 1 up: the first levels come after a few jobs, the last take many heists. */
export const THIEVING_XP = [0, 150, 450, 1_000, 1_800, 3_000, 4_500, 6_500, 9_000, 12_000] as const;

/** Seconds before the police answer a crime that starts a chase: at once at level 1, this long at the top level. */
export const MAX_POLICE_RESPONSE_SECONDS = 20;

/** Seconds out of sight before the police lose the player, at level 1 and at the top level, at every wanted level. */
export const LOSE_AFTER_SECONDS = { first: 120, last: 30 } as const;

/** XP for each star the police were after the player with when they first lose them in a chase. */
export const ESCAPE_XP_PER_STAR = 40;

export const THIEVING_BLURB =
  'How long the police take to answer a crime and how soon they lose you. Earned by fencing stolen goods and cars (the square root of their value in XP) and by losing the police.';

function share(level: number): number {
  const clamped = Math.max(MIN_THIEVING_LEVEL, Math.min(MAX_THIEVING_LEVEL, Math.round(level)));
  return (clamped - MIN_THIEVING_LEVEL) / (MAX_THIEVING_LEVEL - MIN_THIEVING_LEVEL);
}

export function thievingLevel(xp: number): number {
  let level = 0;
  for (const start of THIEVING_XP) if (xp >= start) level++;
  return Math.max(MIN_THIEVING_LEVEL, level);
}

/** The XP a level starts at, which the Sandbox sets a level to. */
export function thievingXpFor(level: number): number {
  return THIEVING_XP[Math.max(MIN_THIEVING_LEVEL, Math.min(MAX_THIEVING_LEVEL, Math.round(level))) - 1] ?? 0;
}

export function thievingProgress(xp: number): ThievingProgress {
  const level = thievingLevel(xp);
  const start = thievingXpFor(level);
  const next = level < MAX_THIEVING_LEVEL ? thievingXpFor(level + 1) : null;
  return { level, xp, start, next, share: next === null ? 1 : (xp - start) / (next - start) };
}

/** Whole seconds between a crime that starts a chase and the police answering it. */
export function policeResponseSeconds(level: number): number {
  return Math.round(MAX_POLICE_RESPONSE_SECONDS * share(level));
}

export function loseAfterSeconds(level: number): number {
  return Math.round(LOSE_AFTER_SECONDS.first + (LOSE_AFTER_SECONDS.last - LOSE_AFTER_SECONDS.first) * share(level));
}

/** XP for fencing something stolen, from its value: the square root, so a car is worth more than an apple but not a thousand apples. */
export function fenceXp(value: number): number {
  return Math.round(Math.sqrt(Math.max(0, value)));
}

export const thievingStateSchema = z.object({
  xp: z.number().finite().min(0).default(0),
});
export type ThievingState = z.infer<typeof thievingStateSchema>;
