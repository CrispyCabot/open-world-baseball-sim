export const STARTING_MONEY = 1_000_000;

export const BATTING_PRACTICE_PRICE = 50;
export const BATTING_PRACTICE_MINUTES = 10;

export const BALLPARK_PRICE = 250_000;

export const PROPERTIES = ['ballpark'] as const;
export type Property = (typeof PROPERTIES)[number];

export const PROPERTY_PRICES: Record<Property, number> = { ballpark: BALLPARK_PRICE };

export function formatMoney(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}
