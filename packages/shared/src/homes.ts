import { z } from 'zod';
import type { HomeTierSpec } from './HomeTierSpec.js';

const finite = z.number().finite();

/** Bought in order, each after the last. A tier is data, so a later feature only needs to read it here. */
export const HOME_TIERS = ['starter', 'comfortable', 'luxury'] as const;
export type HomeTier = (typeof HOME_TIERS)[number];

export const HOME_TIER_SPECS: Record<HomeTier, HomeTierSpec> = {
  starter: { name: 'Starter', share: 0, spots: 1, blurb: 'A bed, a kitchenette, a sofa and a TV over a one car garage' },
  comfortable: { name: 'Comfortable', share: 0.4, spots: 2, blurb: 'Wood floors, a bigger bed and TV, a dining table, warmer lights and a two car garage with a workbench' },
  luxury: { name: 'Luxury', share: 1, spots: 4, blurb: 'Dark wood and stone, a kitchen island, a king bed, a cinema screen, cove lighting and a four car showroom garage' },
};

/** A home costs base plus its footprint, more the nearer its block is to the park. */
export const HOME_PRICING = {
  base: 10_000,
  perSquareMetre: 220,
  step: 500,
  location: { nearPark: 1.6, core: 1.25, outer: 1 },
} as const;
export type HomeLocation = keyof typeof HOME_PRICING.location;

export function homePrice(footprint: number, location: HomeLocation): number {
  const raw = HOME_PRICING.base + footprint * HOME_PRICING.perSquareMetre * HOME_PRICING.location[location];
  return Math.round(raw / HOME_PRICING.step) * HOME_PRICING.step;
}

export function homeTierPrice(price: number, tier: HomeTier): number {
  return Math.round((price * HOME_TIER_SPECS[tier].share) / HOME_PRICING.step) * HOME_PRICING.step;
}

/** A home the player owns, by its building's id, with its tier and everything spent on it. */
export const ownedHomeSchema = z.object({
  id: z.string().min(1).max(64),
  tier: z.enum(HOME_TIERS).default('starter'),
  spent: finite.min(0).default(0),
});
export type OwnedHome = z.infer<typeof ownedHomeSchema>;

export const homesStateSchema = z.object({
  owned: z.array(ownedHomeSchema).max(400).default([]),
});
export type HomesState = z.infer<typeof homesStateSchema>;
