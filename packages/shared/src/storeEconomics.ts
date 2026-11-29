import { ownedCarValue, type OwnedCarModel } from './ownedCars.js';
import type { StoreEconomy } from './StoreEconomy.js';
import { STORE_ITEMS, type StoreKind } from './stores.js';

export const STORE_ECONOMY: Record<StoreKind, StoreEconomy> = {
  grocery: { price: 12_000, slotUnits: 2, saleSeconds: 5, wholesale: 0.4 },
  pizza: { price: 35_000, slotUnits: 2, saleSeconds: 7, wholesale: 0.35 },
  mechanic: { price: 90_000, slotUnits: 2, saleSeconds: 30, wholesale: 0.5 },
  bat: { price: 40_000, slotUnits: 3, saleSeconds: 38, wholesale: 0.5 },
  glove: { price: 45_000, slotUnits: 3, saleSeconds: 40, wholesale: 0.5 },
  jewelry: { price: 240_000, slotUnits: 1, saleSeconds: 140, wholesale: 0.55 },
  car: { price: 550_000, slotUnits: 1, saleSeconds: 720, wholesale: 0.82 },
  barber: { price: 0, slotUnits: 0, saleSeconds: 60, wholesale: 0 },
  gym: { price: 0, slotUnits: 0, saleSeconds: 60, wholesale: 0 },
  cages: { price: 0, slotUnits: 0, saleSeconds: 60, wholesale: 0 },
};

/** What one training set costs at the city's gym and batting cages; the ballpark's own facilities are free. */
export const TRAINING_SESSION_FEES = { gym: 75, cages: 60 } as const;

export function trainingFee(kind: keyof typeof TRAINING_SESSION_FEES): number {
  return TRAINING_SESSION_FEES[kind];
}

/** Share of the store's price that each tier costs to reach from the one below it; tier 0 comes with the store. */
export const STORE_TIER_COSTS = [0, 0.35, 0.7, 1.2] as const;
/** Each tier multiplies what an item sells for. */
export const STORE_TIER_EARNINGS = [1, 1.25, 1.6, 2.1] as const;
/** Each tier multiplies how fast items sell. */
export const STORE_TIER_SPEED = [1, 1.15, 1.35, 1.6] as const;

export const MARKETING_SHARE = 0.03;
export const MARKETING_SECONDS = 600;
export const MARKETING_SPEED = 2.5;

/**
 * A hired manager: a one-off fee (a share of the store's price) and a cut of every sale's margin, the sale price less the
 * item's wholesale cost. It restocks from the store's cash once the wall is down to restockBelow, buying at least a batch.
 */
export const STORE_MANAGER = { hireShare: 0.05, cut: 0.25, restockBelow: 0.25, batch: 0.2 } as const;

/** Stores keep trading while the game is closed, for at most this many real seconds, at the 1x pace. */
export const OFFLINE_CAP_SECONDS = 8 * 3600;

export const PIZZA_JOB = {
  base: 60,
  perMetre: 0.45,
  perTurn: 12,
  /** Seconds allowed before the payout reaches zero: this plus secondsPerMetre for every metre of the route. */
  minSeconds: 35,
  secondsPerMetre: 0.16,
  ownerBonus: 120,
  minMetres: 160,
  maxMetres: 700,
} as const;

/** Restoring a vehicle at the mechanic: this much per point of health missing, less the owner's discount; a wreck adds the tow. */
export const REPAIR = { perPoint: 60, ownerDiscount: 0.5, tow: 2_000 } as const;

export function repairPrice(damage: number, owner: boolean): number {
  const missing = Math.max(0, Math.min(100, damage));
  return Math.ceil(missing * REPAIR.perPoint * (owner ? 1 - REPAIR.ownerDiscount : 1));
}

/** Towing an owned special car's wreck to the mechanic and rebuilding it from nothing. */
export function rebuildPrice(owner: boolean): number {
  return repairPrice(100, owner) + REPAIR.tow;
}

function hundreds(amount: number): number {
  return Math.round(amount / 100) * 100;
}

/** Getting back an owned car that blew up or was towed off the street: a share of its value, less the owner's discount. */
export const REBUY = { share: 0.5 } as const;

export function rebuyPrice(model: OwnedCarModel, owner: boolean): number {
  return hundreds(ownedCarValue(model) * REBUY.share * (owner ? 1 - REPAIR.ownerDiscount : 1));
}

/** A repair on an owned car never costs more than buying the same car back. */
export function ownedRepairPrice(model: OwnedCarModel, damage: number, owner: boolean): number {
  return Math.min(repairPrice(damage, owner), rebuyPrice(model, owner));
}

export function storeTierPrice(kind: StoreKind, tier: number): number {
  return hundreds(STORE_ECONOMY[kind].price * (STORE_TIER_COSTS[tier] ?? 0));
}

export function marketingPrice(kind: StoreKind): number {
  return hundreds(STORE_ECONOMY[kind].price * MARKETING_SHARE);
}

export function salePrice(basePrice: number, tier: number): number {
  return Math.round(basePrice * (STORE_TIER_EARNINGS[tier] ?? 1));
}

/** What refilling one unit costs, from the kind's average item price. */
export function unitCost(kind: StoreKind): number {
  const list = STORE_ITEMS[kind];
  const average = list.reduce((sum, item) => sum + item.price, 0) / Math.max(1, list.length);
  return Math.max(1, Math.round(average * STORE_ECONOMY[kind].wholesale));
}

export function managerFee(kind: StoreKind): number {
  return hundreds(STORE_ECONOMY[kind].price * STORE_MANAGER.hireShare);
}

/** What the manager keeps of one sale: its share of what the sale took over the item's wholesale cost. */
export function managerCut(kind: StoreKind, basePrice: number, takings: number): number {
  return Math.round(Math.max(0, takings - basePrice * STORE_ECONOMY[kind].wholesale) * STORE_MANAGER.cut);
}

/** Seconds between sales for a tier, with or without a marketing campaign running. */
export function saleInterval(kind: StoreKind, tier: number, marketing: boolean): number {
  return STORE_ECONOMY[kind].saleSeconds / (STORE_TIER_SPEED[tier] ?? 1) / (marketing ? MARKETING_SPEED : 1);
}
