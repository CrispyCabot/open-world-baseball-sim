import { z } from 'zod';
import { SPECIAL_CAR_PRICES } from './economy.js';

const finite = z.number().finite();

/** Heat is the dollar value of everything stolen plus every shot that hit the police; it cools off a star at a time once the police lose you. */
export const WANTED_LEVELS = 5;

/** The heat each wanted level starts at, from one star up: any theft is one star, a street car two, the dearest jewelry or a showroom car three or more. */
export const WANTED_THRESHOLDS = [1, 2_500, 15_000, 50_000, 150_000] as const;

/** Officers out on the street at each wanted level, from no stars up; each drives a police car of their own. */
export const OFFICERS_BY_LEVEL = [0, 1, 2, 4, 6, 8] as const;

/** Bail as a share of the money in hand (store cash not counted) at each wanted level, from no stars up. */
export const BAIL_SHARES = [0, 0.2, 0.3, 0.4, 0.5, 0.6] as const;

export const SKETCHY_SHOP = {
  /** What the shop pays for a stolen item, as a share of its shelf price. */
  itemShare: 0.4,
  /** What the shop pays for a stolen car, as a share of its value. */
  carShare: 0.3,
  gunPrice: 7_500,
} as const;

/**
 * What the fixer or the getaway contact charges to clear the heat at each wanted level, from no stars up: at least what
 * the Sketchy Shop pays for the dearest car that reaches the level, so one stolen car never pays for its own clean slate.
 */
export const CLEAR_HEAT_PRICES = [0, 1_000, 4_000, 15_000, 45_000, 120_000] as const;

/** What the contact at a getaway spot pays for a stolen car handed over there, as a share of its value: half the Sketchy Shop's. */
export const GETAWAY_CAR_SHARE = SKETCHY_SHOP.carShare / 2;

/** A jewelry store's alarm: what is taken there counts this many times over, and the first piece sets the wanted level to at least minimumLevel stars. */
export const JEWELRY_ALARM = {
  heatMultiplier: 2,
  minimumLevel: 3,
} as const;

/** Heat added by every shot that hits an officer or a police car. */
export const SHOT_HEAT = 4_000;

/** The street vehicles that can be stolen from the curb or out of traffic. */
export const STREET_VEHICLES = ['sedan', 'suv', 'pickup', 'boxTruck', 'bus', 'semi', 'semiTrailer', 'towTruck', 'superCar'] as const;
export type StreetVehicle = (typeof STREET_VEHICLES)[number];

export const STREET_VEHICLE_NAMES: Record<StreetVehicle, string> = {
  sedan: 'sedan',
  suv: 'SUV',
  pickup: 'pickup truck',
  boxTruck: 'box truck',
  bus: 'bus',
  semi: 'semi truck',
  semiTrailer: 'semi truck with a trailer',
  towTruck: 'tow truck',
  superCar: 'super car',
};

/** What a stolen street vehicle is worth: its heat, and what the Sketchy Shop's share is taken from. Dealership cars use their sticker price. */
export const STOLEN_VEHICLE_VALUES: Record<StreetVehicle, number> = {
  sedan: 4_000,
  suv: 6_500,
  pickup: 5_500,
  boxTruck: 9_000,
  bus: 16_000,
  semi: 22_000,
  semiTrailer: 30_000,
  towTruck: 14_000,
  superCar: SPECIAL_CAR_PRICES.superCar,
};

export function wantedLevel(heat: number): number {
  let level = 0;
  for (const threshold of WANTED_THRESHOLDS) if (heat >= threshold) level++;
  return level;
}

function atLevel(shares: readonly number[], level: number): number {
  return shares[Math.max(0, Math.min(WANTED_LEVELS, Math.round(level)))] ?? 0;
}

export function officersFor(level: number): number {
  return atLevel(OFFICERS_BY_LEVEL, level);
}

export function clearHeatPrice(level: number): number {
  return atLevel(CLEAR_HEAT_PRICES, level);
}

export function bailFor(level: number, money: number): number {
  return Math.round(Math.max(0, money) * atLevel(BAIL_SHARES, level));
}

/** The heat left once a star cools off: the start of the level below, or nothing from one star. */
export function cooledHeat(heat: number): number {
  const level = wantedLevel(heat);
  return level <= 1 ? 0 : (WANTED_THRESHOLDS[level - 2] ?? 0);
}

/** One stolen item carried in the player's pockets, with its shelf price. */
export const lootItemSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().max(60),
  value: finite.min(0),
});
export type LootItem = z.infer<typeof lootItemSchema>;

/** Heat, stolen goods, the gun, and the bail owed while in jail. */
export const crimeStateSchema = z.object({
  heat: finite.min(0).default(0),
  loot: z.array(lootItemSchema).max(300).default([]),
  gun: z.boolean().default(false),
  jail: z.object({ bail: finite.min(0), level: z.number().int().min(0).max(WANTED_LEVELS) }).nullable().default(null),
});
export type CrimeState = z.infer<typeof crimeStateSchema>;
