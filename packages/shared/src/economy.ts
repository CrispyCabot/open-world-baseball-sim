export const STARTING_MONEY = 1_000_000;

/** One block of practice time, bought at the board and usable by every drill. */
export const PRACTICE_PRICE = 50;
export const PRACTICE_MINUTES = 10;

export const DRILLS = ['batting', 'groundBalls', 'flyBalls'] as const;
export type Drill = (typeof DRILLS)[number];

export const BALLPARK_PRICE = 250_000;

export const PROPERTIES = ['ballpark'] as const;
export type Property = (typeof PROPERTIES)[number];

export const PROPERTY_PRICES: Record<Property, number> = { ballpark: BALLPARK_PRICE };

export function formatMoney(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}
