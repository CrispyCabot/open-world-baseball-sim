import { z } from 'zod';
import { carLookSchema } from './carLook.js';
import { SPECIAL_CARS } from './economy.js';
import { OWNED_CAR_MODELS } from './ownedCars.js';
import { STORE_KINDS, STORE_TIER_COUNT } from './stores.js';

const finite = z.number().finite();

/** A store's manager: whether one is on the job, its name, and every fee and cut paid to managers, kept after one leaves. */
export const storeManagerSchema = z.object({
  hired: z.boolean().default(false),
  name: z.string().max(30).default(''),
  paid: finite.min(0).default(0),
});
export type StoreManager = z.infer<typeof storeManagerSchema>;

/** A store the player owns: its tier, what has been spent on it, the units left in each wall slot, any campaign, its cash and its takings. */
export const ownedStoreSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(STORE_KINDS),
  name: z.string().max(60).default(''),
  tier: z.number().int().min(0).max(STORE_TIER_COUNT - 1).default(0),
  spent: finite.min(0).default(0),
  stock: z.array(z.number().int().min(0)).max(64).default([]),
  /** The catalogue index of the item each slot was last filled with. */
  items: z.array(z.number().int().min(0)).max(64).default([]),
  restocks: z.number().int().min(0).default(0),
  marketingLeft: finite.min(0).default(0),
  restocking: z.boolean().default(false),
  /** Takings held in the store until the owner takes them. */
  cash: finite.min(0).default(0),
  revenue: finite.min(0).default(0),
  restockSpent: finite.min(0).default(0),
  sold: z.number().int().min(0).default(0),
  /** The game day that dayRevenue and daySold count. */
  day: z.number().int().min(0).default(0),
  dayRevenue: finite.min(0).default(0),
  daySold: z.number().int().min(0).default(0),
  manager: storeManagerSchema.prefault({}),
});
export type OwnedStore = z.infer<typeof ownedStoreSchema>;

/**
 * A car the player owns. fleet is the id of a vehicle the city parked, claimed in a garage; the rest are made again on
 * load. lost is a car towed off the street, waiting at the mechanic to be bought back.
 */
export const ownedCarSchema = z.object({
  model: z.enum(OWNED_CAR_MODELS),
  color: z.string().max(16),
  look: carLookSchema.prefault({}),
  fleet: z.number().int().min(0).nullable().default(null),
  lost: z.boolean().default(false),
});
export type OwnedCar = z.infer<typeof ownedCarSchema>;

/** Every store, car and pizza job the player has, and when it was saved so stores can trade while away. */
export const storesStateSchema = z.object({
  owned: z.array(ownedStoreSchema).max(200).default([]),
  savedAt: finite.nullable().default(null),
  cars: z.array(ownedCarSchema).max(200).default([]),
  /** The mechanic's work on each owned special car. */
  specialLooks: z.partialRecord(z.enum(SPECIAL_CARS), carLookSchema).default({}),
  bag: z.record(z.string().max(40), z.number().int().min(0)).default({}),
  job: z.object({ hired: z.boolean().default(false), deliveries: z.number().int().min(0).default(0) }).prefault({}),
});
export type StoresState = z.infer<typeof storesStateSchema>;
