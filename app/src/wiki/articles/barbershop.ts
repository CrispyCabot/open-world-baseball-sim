import { BARBER_FEES, FACIAL_HAIR_NAMES, HAIR_STYLE_NAMES, formatMoney, type Appearance } from '@owbs/shared';
import { table, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

const LOOK_FIELDS: Record<keyof Appearance, string> = {
  hairStyle: 'Haircut',
  hair: 'Hair colour',
  facialHair: 'Facial hair',
  skin: 'Skin tone',
  shirt: 'Shirt',
  pants: 'Trousers',
  shoes: 'Shoes',
  cap: 'Cap on or off',
  capColor: 'Cap colour (while wearing one)',
};

export function barbershopArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  return {
    id: 'barbershop',
    title: 'The barbershop',
    group: 'Stores',
    summary: 'Changing your player\'s hair, face, skin tone, clothes and cap.',
    keywords: ['barber', 'haircut', 'hair', 'beard', 'look', 'appearance', 'clothes', 'shirt', 'cap', 'outfit', 'skin'],
    sections: [
      {
        title: 'A new look',
        blocks: [
          text(`Barbershops are dotted round the city (look for the striped pole on the map). Press ${use} at the desk: the camera turns you to the mirrors and every change shows on your player straight away. You pay once, for every field that differs from your saved look, and closing without paying keeps the old one. Barbershops cannot be bought.`),
          text(`Haircuts: ${Object.values(HAIR_STYLE_NAMES).join(', ')}. Facial hair: ${Object.values(FACIAL_HAIR_NAMES).join(', ')}.`),
          table(
            ['Change', 'Fee'],
            (Object.keys(BARBER_FEES) as (keyof Appearance)[]).map((field) => [LOOK_FIELDS[field], formatMoney(BARBER_FEES[field])]),
          ),
          text('Your look is saved with your game and used everywhere you appear, in the city and on the field.'),
        ],
      },
    ],
    related: ['stores', 'saving'],
  };
}
