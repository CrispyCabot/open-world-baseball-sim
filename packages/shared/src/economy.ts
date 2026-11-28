export const STARTING_MONEY = 1_000_000;

export const BATTING_PRACTICE_PRICE = 50;
export const BATTING_PRACTICE_MINUTES = 10;
export const GROUND_BALL_PRACTICE_PRICE = 50;
export const GROUND_BALL_PRACTICE_MINUTES = 10;
export const FLY_BALL_PRACTICE_PRICE = 50;
export const FLY_BALL_PRACTICE_MINUTES = 10;

export const DRILLS = ['batting', 'groundBalls', 'flyBalls'] as const;
export type Drill = (typeof DRILLS)[number];

export const DRILL_PRICES: Record<Drill, { price: number; minutes: number }> = {
  batting: { price: BATTING_PRACTICE_PRICE, minutes: BATTING_PRACTICE_MINUTES },
  groundBalls: { price: GROUND_BALL_PRACTICE_PRICE, minutes: GROUND_BALL_PRACTICE_MINUTES },
  flyBalls: { price: FLY_BALL_PRACTICE_PRICE, minutes: FLY_BALL_PRACTICE_MINUTES },
};

export const BALLPARK_PRICE = 250_000;

export const PROPERTIES = ['ballpark'] as const;
export type Property = (typeof PROPERTIES)[number];

export const PROPERTY_PRICES: Record<Property, number> = { ballpark: BALLPARK_PRICE };

export function formatMoney(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}
