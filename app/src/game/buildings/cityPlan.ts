import { SHOP_KINDS, STORE_BRANDS, type StoreKind } from '@owbs/shared';
import type { BuildingPlan } from './BuildingPlan.js';
import { planBuilding } from './planning.js';
import { hashString } from './hash.js';
import type { BuildingRegistry } from './registry.js';
import type { StoreFrontPlan } from './StoreFrontPlan.js';

/**
 * Plans every enterable building. Any kind of shop the seeded draw left without a front off the ballpark plots is given
 * the first front of the most common kind there, so every kind stays open to visit however far the park grows. A seeded
 * city only takes from a kind with a front to spare, and never from a barbershop, which has no wall slots.
 */
export function planCity(registry: BuildingRegistry): BuildingPlan[] {
  const plans = registry.enterable.map(planBuilding);
  const seeded = registry.design.seed !== null;
  const fronts = plans
    .filter((plan) => plan.record.plot === null)
    .flatMap((plan) => plan.floors.flatMap((floor) => floor.stores))
    .filter((store) => (SHOP_KINDS as readonly StoreKind[]).includes(store.kind));
  for (const kind of SHOP_KINDS) {
    if (fronts.some((store) => store.kind === kind)) continue;
    const counts = new Map<StoreKind, StoreFrontPlan[]>();
    for (const store of fronts) counts.set(store.kind, [...(counts.get(store.kind) ?? []), store]);
    const common = [...counts.values()].filter((list) => !seeded || (list.length > 1 && list[0]?.kind !== 'barber')).sort((a, b) => b.length - a.length)[0];
    const donor = common?.sort((a, b) => a.id.localeCompare(b.id))[0];
    if (!donor) continue;
    donor.kind = kind;
    if (seeded && kind === 'barber') donor.slots = [];
    const brands = STORE_BRANDS[kind];
    donor.name = brands[hashString(donor.id) % brands.length] ?? donor.name;
  }
  return plans;
}
