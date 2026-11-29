import { z } from 'zod';
import { CONCESSION_ITEMS, CONCESSION_LEVEL_COUNT } from './concessions.js';

const finite = z.number().finite();

/** One ballpark concession stand: its level, menu and prices, the cash it holds and its books. */
export const concessionStandSchema = z.object({
  id: z.string().min(1).max(40),
  level: z.number().int().min(0).max(CONCESSION_LEVEL_COUNT - 1).default(0),
  menu: z.array(z.enum(CONCESSION_ITEMS)).max(12).default([]),
  prices: z.partialRecord(z.enum(CONCESSION_ITEMS), z.number().int().min(1).max(1_000)).default({}),
  /** Upgrades and menu kit bought for it. */
  spent: finite.min(0).default(0),
  /** Takings held at the stand until the owner takes them. */
  cash: finite.min(0).default(0),
  revenue: finite.min(0).default(0),
  foodCost: finite.min(0).default(0),
  sold: z.number().int().min(0).default(0),
  /** The game day that dayRevenue and daySold count. */
  day: z.number().int().min(0).default(0),
  dayRevenue: finite.min(0).default(0),
  daySold: z.number().int().min(0).default(0),
});
export type ConcessionStand = z.infer<typeof concessionStandSchema>;

/** Every concession stand the park has had, kept by its spot so a stand keeps its level when the park grows. */
export const concessionsStateSchema = z.object({
  stands: z.array(concessionStandSchema).max(40).default([]),
  savedAt: finite.nullable().default(null),
});
export type ConcessionsState = z.infer<typeof concessionsStateSchema>;
