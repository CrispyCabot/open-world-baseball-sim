import { CAR_LOOK_FEES, CAR_LOOK_NAMES, CAR_LOOK_OWNER_SHARE, REBUY, REPAIR, STARTER_CAR, STORE_ECONOMY, formatMoney, rebuildPrice, rebuyPrice, type CarLook } from '@owbs/shared';
import { list, table, text } from '../blocks.js';
import { keyFor, percent } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

const LOOK_FIELDS: Record<keyof CarLook, string> = {
  paint: 'Paint colour',
  finish: 'Paint finish',
  accent: 'Accent and trim colour',
  spoiler: 'Spoiler',
  front: 'Front kit',
  skirts: 'Side skirts',
  hood: 'Hood scoops',
  wheels: 'Wheel style',
  rim: 'Rim colour',
  tint: 'Window tint',
  ride: 'Ride height',
  underglow: 'Underglow',
};

function options(field: keyof CarLook): string {
  const names: Partial<Record<keyof CarLook, Record<string, string>>> = CAR_LOOK_NAMES;
  const choices = names[field];
  if (choices) return Object.values(choices).join(', ');
  return field === 'skirts' ? 'On or off' : 'A choice of colours';
}

export function mechanicArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  return {
    id: 'mechanic',
    title: 'The mechanic and car customization',
    group: 'Stores',
    summary: 'Repairing vehicles, rebuilding your wrecked cars, and doing up the cars you own.',
    keywords: ['mechanic', 'garage', 'repair', 'fix', 'tow', 'rebuild', 'buy back', 'towed', 'customize', 'paint', 'spoiler', 'wheels', 'tint', 'underglow', 'ride height', 'body kit'],
    sections: [
      {
        title: 'Repairs',
        blocks: [
          text(`The mechanic is in a wide building next to the dealership, with a garage bay inside. Drive any damaged vehicle into the bay, stop, and press ${use} to fix it: ${formatMoney(REPAIR.perPoint)} for every point of health missing (${percent(REPAIR.ownerDiscount)} off for the mechanic's owner). It comes back to full health.`),
          text(`A wreck is written off unless it is yours. A repair on one of your own cars never costs more than buying the same car back.`),
        ],
      },
      {
        title: 'Rebuilding and buying back your cars',
        blocks: [
          text(`When one of your cars is wrecked anywhere in the city the mechanic's counter screen lists it; tow trucks never take your own cars, so the wreck stays where it is until then. Pay and the same car, in its colour and with its look, waits in the bay as good as new.`),
          list(
            `The super car: towed in and rebuilt for ${formatMoney(rebuildPrice(false))} (${formatMoney(rebuildPrice(true))} for the owner).`,
            `Every other car of yours: ${percent(REBUY.share)} of what it is worth, its sticker price for a dealership car or its street value for one you claimed in your garage (${percent(REPAIR.ownerDiscount)} off for the mechanic's owner).`,
            `The ${STARTER_CAR.name}, your starter car, is worth ${formatMoney(STARTER_CAR.value)}, so it comes back for ${formatMoney(rebuyPrice('starter', false))}.`,
          ),
        ],
      },
      {
        title: 'Customizing a car',
        blocks: [
          text(`Bring a car you own (the starter car, one bought at the dealership or claimed in your garage, or the super car) into the bay with nothing to fix and press ${use} to customize it. The camera circles the car and every pick shows on it straight away. You pay once for every field that differs from the car's saved look; closing without paying puts the old look back.`),
          table(
            ['Change', 'Fee', 'Choices'],
            (Object.keys(CAR_LOOK_FEES) as (keyof CarLook)[]).map((field) => [LOOK_FIELDS[field], formatMoney(CAR_LOOK_FEES[field]), options(field)]),
          ),
          text(`The mechanic's owner pays ${percent(CAR_LOOK_OWNER_SHARE)} of these fees. A new look keeps any dents and scorch marks, and each car's look is saved with your game.`),
        ],
      },
      {
        title: 'Owning the mechanic',
        blocks: [
          list(
            `It costs ${formatMoney(STORE_ECONOMY.mechanic.price)} and sells car parts off its walls like any other store.`,
            'Its owner gets the repair and customization discounts above.',
          ),
        ],
      },
    ],
    related: ['crashes', 'dealership', 'owning-stores'],
  };
}
