/** Every vehicle model drawn from a GLB in assets/models/vehicles/, built from models/vehicles/<name>.sculta. */
export const VEHICLE_MODELS = [
  'sedan',
  'suv',
  'pickup',
  'police',
  'starter',
  'towTruck',
  'boxTruck',
  'bus',
  'semi',
  'semiTrailer',
  'superCar',
  'zipHatch',
  'familyWagon',
  'boxVan',
  'rallyCoupe',
  'muscle',
  'roadster',
  'stretchLimo',
  'monsterPickup',
  'rocketGt',
] as const;

export type VehicleModelName = (typeof VEHICLE_MODELS)[number];
