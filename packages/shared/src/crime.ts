import { z } from 'zod';
import { SPECIAL_CAR_PRICES } from './economy.js';

const finite = z.number().finite();

/** Heat is the dollar value of everything stolen plus every shot that hit the police; it only clears at the phone or in jail. */
export const WANTED_LEVELS = 5;

/** The heat each wanted level starts at, from one star up: any theft is one star, a street car two, the dearest jewelry or a showroom car three or more. */
export const WANTED_THRESHOLDS = [1, 2_500, 15_000, 50_000, 150_000] as const;

/** Officers out on the street at each wanted level, from no stars up; each drives a police car of their own. */
export const OFFICERS_BY_LEVEL = [0, 1, 2, 3, 4, 6] as const;

/** Bail as a share of the money in hand (store cash not counted) at each wanted level, from no stars up. */
export const BAIL_SHARES = [0, 0.2, 0.3, 0.4, 0.5, 0.6] as const;

/** The fixer's fee on the home phone as a share of the money in hand at each wanted level, reaching all of it at five stars. */
export const FIXER_SHARES = [0, 0.1, 0.25, 0.45, 0.7, 1] as const;
/** The least the fixer takes per star, though never more than the money in hand. */
export const FIXER_MINIMUM_PER_STAR = 500;

export const SKETCHY_SHOP = {
  /** What the shop pays for a stolen item, as a share of its shelf price. */
  itemShare: 0.4,
  /** What the shop pays for a stolen car, as a share of its value. */
  carShare: 0.3,
  gunPrice: 7_500,
} as const;

/** Heat added by every shot that hits an officer or a police car. */
export const SHOT_HEAT = 4_000;

/** The street vehicles that can be taken out of traffic. */
export const STREET_VEHICLES = ['sedan', 'suv', 'pickup', 'boxTruck', 'bus', 'semi', 'semiTrailer', 'superCar'] as const;
export type StreetVehicle = (typeof STREET_VEHICLES)[number];

/** What a stolen street vehicle is worth: its heat, and what the Sketchy Shop's share is taken from. Dealership cars use their sticker price. */
export const STOLEN_VEHICLE_VALUES: Record<StreetVehicle, number> = {
  sedan: 4_000,
  suv: 6_500,
  pickup: 5_500,
  boxTruck: 9_000,
  bus: 16_000,
  semi: 22_000,
  semiTrailer: 30_000,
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

export function bailFor(level: number, money: number): number {
  return Math.round(Math.max(0, money) * atLevel(BAIL_SHARES, level));
}

export function fixerFee(level: number, money: number): number {
  if (level <= 0) return 0;
  const cash = Math.max(0, money);
  return Math.round(Math.min(cash, Math.max(cash * atLevel(FIXER_SHARES, level), FIXER_MINIMUM_PER_STAR * level)));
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
