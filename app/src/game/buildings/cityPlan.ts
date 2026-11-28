import { SHOP_KINDS, STORE_BRANDS, type StoreKind } from '@owbs/shared';
import type { BuildingPlan } from './BuildingPlan.js';
import { planBuilding } from './floorPlan.js';
import { hashString } from './hash.js';
import type { BuildingRegistry } from './registry.js';
import type { StoreFrontPlan } from './StoreFrontPlan.js';

/**
 * Plans every enterable building. Store buildings never stand on ballpark plots, so any kind of store front the
 * seeded draw left out is given to the first store of the most common kind, which keeps every kind open to visit.
 */
export function planCity(registry: BuildingRegistry): BuildingPlan[] {
  const plans = registry.enterable.map(planBuilding);
  const fronts = plans.flatMap((plan) => plan.floors.flatMap((floor) => floor.stores)).filter((store) => (SHOP_KINDS as readonly StoreKind[]).includes(store.kind));
  for (const kind of SHOP_KINDS) {
    if (fronts.some((store) => store.kind === kind)) continue;
    const counts = new Map<StoreKind, StoreFrontPlan[]>();
    for (const store of fronts) counts.set(store.kind, [...(counts.get(store.kind) ?? []), store]);
    const common = [...counts.values()].sort((a, b) => b.length - a.length)[0];
    const donor = common?.sort((a, b) => a.id.localeCompare(b.id))[0];
    if (!donor) continue;
    donor.kind = kind;
    const brands = STORE_BRANDS[kind];
    donor.name = brands[hashString(donor.id) % brands.length] ?? donor.name;
  }
  return plans;
}
