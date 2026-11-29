import { STOLEN_VEHICLE_VALUES, STREET_VEHICLE_NAMES } from './crime.js';
import { CAR_MODELS, CAR_STATS, type CarModel } from './stores.js';

/** The beat-up hatchback every new game starts with; it is the player's own, so driving it is never a crime. */
export const STARTER_CAR = { name: 'Rustbucket', value: 1_600 } as const;

/** Street vehicles that become the player's once parked in their garage; the super car is bought, never claimed. */
export const CLAIMABLE_VEHICLES = ['sedan', 'suv', 'pickup', 'boxTruck', 'bus', 'semi', 'semiTrailer', 'towTruck'] as const;
export type ClaimableVehicle = (typeof CLAIMABLE_VEHICLES)[number];

/** Everything an owned car can be: a dealership model, a street vehicle claimed in a garage, or the starter car. */
export const OWNED_CAR_MODELS = [...CAR_MODELS, ...CLAIMABLE_VEHICLES, 'starter'] as const;
export type OwnedCarModel = (typeof OWNED_CAR_MODELS)[number];

function dealerModel(model: OwnedCarModel): CarModel | null {
  return (CAR_MODELS as readonly string[]).includes(model) ? (model as CarModel) : null;
}

/** What an owned car is worth: the sticker price for a dealership model, the street value for a claimed one. */
export function ownedCarValue(model: OwnedCarModel): number {
  const dealer = dealerModel(model);
  if (dealer) return CAR_STATS[dealer].price;
  return model === 'starter' ? STARTER_CAR.value : STOLEN_VEHICLE_VALUES[model as ClaimableVehicle];
}

export function ownedCarName(model: OwnedCarModel): string {
  const dealer = dealerModel(model);
  if (dealer) return CAR_STATS[dealer].name;
  if (model === 'starter') return STARTER_CAR.name;
  const name = STREET_VEHICLE_NAMES[model as ClaimableVehicle];
  return name.charAt(0).toUpperCase() + name.slice(1);
}
