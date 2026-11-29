import type { SpecialCar } from '@owbs/shared';
import type { CrimeAction } from '../crime/CrimeAction.js';

/** Something the player does on a store, home, elevator, car or job screen. */
export type StoreAction =
  | { kind: 'buyStore' }
  | { kind: 'buyHome' }
  | { kind: 'upgradeHome' }
  | { kind: 'sellHome' }
  | { kind: 'sellStore' }
  | { kind: 'upgrade' }
  | { kind: 'restock' }
  | { kind: 'takeProfits' }
  | { kind: 'hireManager' }
  | { kind: 'fireManager' }
  | { kind: 'marketing' }
  | { kind: 'buyItem'; slot: number }
  | { kind: 'floor'; floor: number }
  | { kind: 'buyCar' }
  | { kind: 'repair' }
  | { kind: 'rebuild'; car: SpecialCar }
  | { kind: 'buySpecial' }
  | { kind: 'customize' }
  | { kind: 'hire' }
  | { kind: 'quit' }
  | { kind: 'deliver' }
  | { kind: 'cancelDelivery' }
  | CrimeAction;
