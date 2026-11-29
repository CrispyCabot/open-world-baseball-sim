import { z } from 'zod';

export const MIN_MOMENTUM = -100;
export const MAX_MOMENTUM = 100;

/** How the team's momentum moves. Form follows results; glow is what a championship leaves behind and fades by season. */
export const MOMENTUM = {
  /** Share of form kept after each of your games, before the result's swing is added. */
  keep: 0.75,
  /** Added for a win, taken for a loss; nothing for a tie. Winning or losing every game settles at the top or bottom. */
  swing: 25,
  /** Added to form when your team makes the playoff. */
  playoffBoost: 15,
  /** Added to form, and to glow, when your team wins the championship. */
  championshipBoost: 20,
  championshipGlow: 30,
  maxGlow: 50,
  /** Shares of form and glow carried into each new season. */
  seasonForm: 0.5,
  seasonGlow: 0.7,
} as const;

/** A value at the coldest momentum, at neutral and at the hottest; momentum between them moves along straight lines. */
export type MomentumCurve = readonly [cold: number, steady: number, hot: number];

/** What momentum does to the fans at a game: how much each buys and how far over the usual price they will go. */
export const MOMENTUM_EFFECTS: Record<'appetite' | 'price', MomentumCurve> = {
  appetite: [0.8, 1, 1.2],
  price: [0.8, 1, 1.3],
};

/** Names for momentum, hottest first; each holds from its value up. */
export const MOMENTUM_NAMES: readonly (readonly [from: number, name: string])[] = [
  [60, 'On fire'],
  [20, 'Hot'],
  [-20, 'Steady'],
  [-60, 'Cold'],
  [MIN_MOMENTUM, 'Ice cold'],
];

export const MOMENTUM_PRESETS = [-100, -50, 0, 50, 100] as const;

export const teamMomentumSchema = z.object({
  form: z.number().finite().min(MIN_MOMENTUM).max(MAX_MOMENTUM).default(0),
  glow: z.number().finite().min(0).max(MOMENTUM.maxGlow).default(0),
});
export type TeamMomentum = z.infer<typeof teamMomentumSchema>;

export function clampMomentum(value: number): number {
  return Math.min(MAX_MOMENTUM, Math.max(MIN_MOMENTUM, value));
}

/** The team's momentum, -100 to 100: its form plus any championship glow. */
export function momentumValue(momentum: TeamMomentum): number {
  return clampMomentum(momentum.form + momentum.glow);
}

export function momentumName(value: number): string {
  return MOMENTUM_NAMES.find(([from]) => value >= from)?.[1] ?? 'Ice cold';
}

export function momentumCurve(value: number, [cold, steady, hot]: MomentumCurve): number {
  const share = clampMomentum(value) / MAX_MOMENTUM;
  return share < 0 ? steady + (steady - cold) * share : steady + (hot - steady) * share;
}
