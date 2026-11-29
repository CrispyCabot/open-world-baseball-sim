import { REPAIR, formatMoney, rebuildPrice } from '@owbs/shared';
import { FIRE_AT, HARMLESS_DV, HEAVY_SMOKE_AT, MAX_DAMAGE, SMOKE_AT, impactDamage } from '../../game/vehicles/damage.js';
import { vehicleSpec } from '../../game/vehicles/kinds.js';
import type { VehicleSpec } from '../../game/vehicles/VehicleSpec.js';
import { list, table, text } from '../blocks.js';
import { mph } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';

const JOLTS = [5, 10, 15, 20, 25];

function damageFrom(spec: VehicleSpec, dv: number): string {
  return String(Math.min(MAX_DAMAGE, Math.round(impactDamage(dv, spec.mass) / (spec.toughness ?? 1))));
}

export function crashesArticle(): WikiArticle {
  const health = (damage: number) => MAX_DAMAGE - damage;
  const sedan = vehicleSpec('sedan');
  const superCar = vehicleSpec('superCar');
  return {
    id: 'crashes',
    title: 'Crashes, damage and repairs',
    group: 'City',
    summary: 'How vehicles take damage, smoke, burn and explode, and how to fix them.',
    keywords: ['crash', 'damage', 'health', 'fire', 'explode', 'explosion', 'wreck', 'smoke', 'dent', 'repair', 'tow'],
    sections: [
      {
        title: 'Collisions',
        blocks: [
          text('Vehicles push each other by weight: a heavy truck shoves a light car aside, and an off-center hit spins it. The body crumples where it is hit, and lighter vehicles crumple more. Hard hits shake the camera. City traffic takes part like everything else: a car that touches another vehicle, another car in traffic included, is knocked off its route, pushed, dented and damaged, and pulls back into its lane once it has stopped, if it still can.'),
        ],
      },
      {
        title: 'Damage',
        blocks: [
          text(`Every vehicle has ${MAX_DAMAGE} health, shown in the top bar while you drive. A hit only hurts once the sudden change in speed it causes is over ${HARMLESS_DV} m/s; after that the damage climbs with the square of it, less for heavier and tougher vehicles. A damaged vehicle gets slower, steers worse and pulls to one side.`),
          table(
            ['Change in speed', `Sedan (${sedan.mass} kg)`, `Super car (${superCar.mass} kg, tougher)`],
            JOLTS.map((dv) => [`${dv} m/s (${mph(dv)})`, damageFrom(sedan, dv), damageFrom(superCar, dv)]),
          ),
          list(
            `At ${health(SMOKE_AT)} health it starts to smoke, and the smoke turns dark at ${health(HEAVY_SMOKE_AT)}.`,
            `At ${health(FIRE_AT)} it catches fire. Flames spread along the body for a few seconds (less if it keeps getting hit), then it explodes.`,
            'An explosion shoves, dents and damages every vehicle close by, so a crowded crash can chain. It throws you out of the vehicle that blew and knocks you down if you stand too close.',
            'What is left is a charred wreck that cannot be driven.',
          ),
        ],
      },
      {
        title: 'Repairs',
        blocks: [
          text(`Drive a damaged vehicle into the mechanic's bay and stop to fix it: ${formatMoney(REPAIR.perPoint)} for every point of health missing, ${Math.round(REPAIR.ownerDiscount * 100)}% off once you own the mechanic.`),
          text(`Wrecks are written off, except a special car you own: the mechanic tows its wreck in from anywhere in the city and rebuilds it for ${formatMoney(rebuildPrice(false))} (${formatMoney(rebuildPrice(true))} for the mechanic's owner), a full repair plus a ${formatMoney(REPAIR.tow)} tow.`),
          text('Where you left the vehicles you drove or hit, and their damage, dents and wrecks, are saved with your game; traffic and cars that pulled over out of traffic are not. Wrecks and badly damaged cars left standing get towed off the map after a while: see The city. A wreck of your own goes to the mechanic to be rebuilt or bought back.'),
        ],
      },
    ],
    related: ['driving', 'mechanic'],
  };
}
