import type { ConcessionItem } from './ConcessionItem.js';
import { MOMENTUM_EFFECTS, momentumCurve, type MomentumCurve } from './momentum.js';
import type { StadiumTier } from './stadium.js';

/** Saves name items by these ids; new ones go on the end. */
export const CONCESSION_ITEMS = [
  'hotDog',
  'pretzel',
  'soda',
  'nachos',
  'burger',
  'iceCream',
  'bbq',
  'pizza',
  'tacos',
  'coffee',
  'fries',
  'lemonade',
  'astroDog',
  'moonPie',
  'cometCola',
  'starFries',
  'orbitTacos',
  'rocketPop',
  'water',
  'popcorn',
  'peanuts',
  'caramelCorn',
  'cottonCandy',
  'churros',
  'souvenirCup',
  'chickenTenders',
  'loadedFries',
  'footlong',
  'helmetSundae',
  'doubleStack',
  'zeroGSmoothie',
  'meteorBites',
  'galaxySundae',
] as const;
export type ConcessionItemId = (typeof CONCESSION_ITEMS)[number];

function signature(name: string, price: number, tier: StadiumTier = 'majorLeagues'): ConcessionItem {
  return { name, price, appeal: 1, level: 0, tier, addCost: 0, signature: true };
}

function extra(name: string, price: number, appeal: number, level: number, addCost: number, tier: StadiumTier = 'majorLeagues'): ConcessionItem {
  return { name, price, appeal, level, tier, addCost, signature: false };
}

export const CONCESSION_MENU: Record<ConcessionItemId, ConcessionItem> = {
  hotDog: signature('Hot dog', 6),
  pretzel: signature('Soft pretzel', 5),
  soda: signature('Fountain soda', 4),
  nachos: signature('Nachos', 7),
  burger: signature('Cheeseburger', 9),
  iceCream: signature('Ice cream cone', 5),
  bbq: signature('Pulled pork sandwich', 11),
  pizza: signature('Pizza slice', 7),
  tacos: signature('Street tacos', 8),
  coffee: signature('Coffee', 4),
  fries: signature('Fries', 5),
  lemonade: signature('Lemonade', 4),
  astroDog: signature('Astro dog', 9, 'spaceLeagues'),
  moonPie: signature('Moon pie', 6, 'spaceLeagues'),
  cometCola: signature('Comet cola', 5, 'spaceLeagues'),
  starFries: signature('Star fries', 7, 'spaceLeagues'),
  orbitTacos: signature('Orbit tacos', 11, 'spaceLeagues'),
  rocketPop: signature('Rocket pop', 6, 'spaceLeagues'),
  water: extra('Bottled water', 3, 0.4, 0, 0),
  popcorn: extra('Popcorn', 5, 0.5, 0, 400),
  peanuts: extra('Peanuts', 4, 0.35, 0, 300),
  caramelCorn: extra('Caramel corn', 5, 0.35, 1, 600),
  cottonCandy: extra('Cotton candy', 5, 0.4, 1, 700),
  churros: extra('Churros', 6, 0.45, 1, 900),
  souvenirCup: extra('Souvenir soda cup', 9, 0.35, 1, 1_200),
  chickenTenders: extra('Chicken tenders', 10, 0.5, 2, 1_800),
  loadedFries: extra('Loaded fries', 9, 0.45, 2, 1_500),
  footlong: extra('Foot-long hot dog', 12, 0.4, 2, 2_000),
  helmetSundae: extra('Sundae in a mini helmet', 12, 0.4, 3, 2_800),
  doubleStack: extra('Double stack burger', 15, 0.45, 3, 3_200),
  zeroGSmoothie: extra('Zero-G smoothie', 10, 0.45, 1, 2_000, 'spaceLeagues'),
  meteorBites: extra('Meteor bites', 12, 0.45, 2, 3_000, 'spaceLeagues'),
  galaxySundae: extra('Galaxy sundae', 16, 0.4, 3, 4_000, 'spaceLeagues'),
};

/** The sign over every concession stand in the park; each names the stand's signature item. */
export const CONCESSION_SIGNS = [
  'HOT DOGS',
  'PRETZELS',
  'DRINKS',
  'NACHOS',
  'BURGERS',
  'ICE CREAM',
  'BBQ',
  'PIZZA',
  'TACOS',
  'COFFEE',
  'FRIES',
  'LEMONADE',
  'ASTRO DOGS',
  'MOON PIES',
  'COMET COLA',
  'STAR FRIES',
  'ORBIT TACOS',
  'ROCKET POPS',
] as const;
export type ConcessionSign = (typeof CONCESSION_SIGNS)[number];

export const CONCESSION_SIGNATURES: Record<ConcessionSign, ConcessionItemId> = {
  'HOT DOGS': 'hotDog',
  PRETZELS: 'pretzel',
  DRINKS: 'soda',
  NACHOS: 'nachos',
  BURGERS: 'burger',
  'ICE CREAM': 'iceCream',
  BBQ: 'bbq',
  PIZZA: 'pizza',
  TACOS: 'tacos',
  COFFEE: 'coffee',
  FRIES: 'fries',
  LEMONADE: 'lemonade',
  'ASTRO DOGS': 'astroDog',
  'MOON PIES': 'moonPie',
  'COMET COLA': 'cometCola',
  'STAR FRIES': 'starFries',
  'ORBIT TACOS': 'orbitTacos',
  'ROCKET POPS': 'rocketPop',
};

/** What a stand starts with beside its signature. */
export const CONCESSION_STARTER: ConcessionItemId = 'water';

/**
 * Stand levels, 0 the base each stand comes with: the upgrade price to reach each, sales a 1x minute the counter can
 * serve, what fans will pay against the base price, and how many items the menu holds.
 */
export const CONCESSION_LEVELS: Readonly<Record<'price' | 'service' | 'quality' | 'slots', readonly number[]> & { names: readonly string[] }> = {
  names: ['Counter', 'Upgraded', 'Deluxe', 'Premium'],
  price: [0, 6_000, 15_000, 32_000],
  service: [3, 5, 8, 12],
  quality: [1, 1.1, 1.25, 1.4],
  slots: [3, 4, 5, 6],
};
export const CONCESSION_LEVEL_COUNT = CONCESSION_LEVELS.price.length;

/**
 * How a stand trades, per 1x minute of store time, only while a season, playoff or scouted game is on; the time accelerator
 * speeds it like the city's stores.
 */
export const CONCESSIONS = {
  /** Share of an item's base price the food and cups cost, paid out of every sale. */
  foodCost: 0.35,
  /** Items a minute one fan in the stands buys during a game, spread over every stand in the park. */
  appetite: 0.02,
  /** Fans at a game pay this much more than the base price before buying less. */
  gameMarkup: 1.2,
  /** Priced under what fans expect, demand climbs by this much of the discount. */
  bargain: 0.6,
  /** Priced over it, demand falls as exp(-elasticity * overshoot), so twice the price sells about a sixth. */
  elasticity: 1.8,
  /** A price can be set from $1 up to this many times the base price. */
  maxShare: 3,
} as const;

/** Fans pay more in the bigger parks. */
export const CONCESSION_TIER_MARKUP: Partial<Record<StadiumTier, number>> = { majorLeagues: 1, spaceLeagues: 1.25 };

/** Share of a park's seats filled for each kind of game, for a team on its coldest, neutral and hottest momentum. */
export const GAME_ATTENDANCE = {
  practice: [0.1, 0.3, 0.5],
  season: [0.15, 0.6, 1],
  playoff: [0.4, 0.85, 1],
  /** A scouted game draws the scout's team's own fans, so your team's momentum does not move it. */
  scouted: [0.5, 0.5, 0.5],
} as const satisfies Record<string, MomentumCurve>;
export type GameKind = keyof typeof GAME_ATTENDANCE;

/** The kinds of game whose fans buy from the stands. */
export const SELLING_GAMES: readonly GameKind[] = ['season', 'playoff', 'scouted'];

export function gameAttendance(kind: GameKind, momentum: number): number {
  return momentumCurve(momentum, GAME_ATTENDANCE[kind]);
}

/** What fans at a game expect to pay for an item at a stand of this level, in this tier, at the team's momentum. */
export function concessionFairPrice(item: ConcessionItemId, level: number, tier: StadiumTier, momentum: number): number {
  const quality = CONCESSION_LEVELS.quality[level] ?? 1;
  return CONCESSION_MENU[item].price * quality * (CONCESSION_TIER_MARKUP[tier] ?? 1) * CONCESSIONS.gameMarkup * momentumCurve(momentum, MOMENTUM_EFFECTS.price);
}

/** How much of the usual demand an item keeps at a price against the price fans expect. */
export function concessionDemand(price: number, fair: number): number {
  const ratio = price / Math.max(0.01, fair);
  return ratio <= 1 ? 1 + CONCESSIONS.bargain * (1 - ratio) : Math.exp(-CONCESSIONS.elasticity * (ratio - 1));
}

export function concessionFoodCost(item: ConcessionItemId): number {
  return CONCESSION_MENU[item].price * CONCESSIONS.foodCost;
}

export function concessionMaxPrice(item: ConcessionItemId): number {
  return Math.round(CONCESSION_MENU[item].price * CONCESSIONS.maxShare * (CONCESSION_TIER_MARKUP.spaceLeagues ?? 1));
}

/** The stand's default price for an item: its base price in that tier, before any game day markup. */
export function concessionDefaultPrice(item: ConcessionItemId, tier: StadiumTier): number {
  return Math.max(1, Math.round(CONCESSION_MENU[item].price * (CONCESSION_TIER_MARKUP[tier] ?? 1)));
}
