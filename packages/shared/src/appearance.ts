import { z } from 'zod';

export const HAIR_STYLES = ['short', 'buzz', 'long', 'ponytail', 'mohawk', 'afro', 'bald'] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];
export const FACIAL_HAIR = ['none', 'stubble', 'moustache', 'goatee', 'beard'] as const;
export type FacialHair = (typeof FACIAL_HAIR)[number];

export const HAIR_STYLE_NAMES: Record<HairStyle, string> = {
  short: 'Short',
  buzz: 'Buzz cut',
  long: 'Long',
  ponytail: 'Ponytail',
  mohawk: 'Mohawk',
  afro: 'Afro',
  bald: 'Shaved',
};

export const FACIAL_HAIR_NAMES: Record<FacialHair, string> = {
  none: 'Clean shaven',
  stubble: 'Stubble',
  moustache: 'Moustache',
  goatee: 'Goatee',
  beard: 'Full beard',
};

export const SKIN_TONES = ['#f6d7c3', '#eac4a4', '#d9a982', '#c58c63', '#a86f4c', '#8a5537', '#6b3f28', '#4a2b1c'] as const;
export const HAIR_COLORS = ['#141010', '#3b2a1e', '#6a4227', '#a5642f', '#d6b26e', '#e8dcc4', '#9b9b9b', '#b8322a', '#2f5fb8', '#6c3fa8'] as const;
export const CLOTHING_COLORS = ['#2f8f83', '#1f3b73', '#b8322a', '#e9e6df', '#26282b', '#2c3440', '#f2c230', '#3f8f3a', '#e07a2e', '#7a4fa8', '#d65a8a', '#8a6a4a'] as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** How the player's figure looks; the defaults are the look every new game starts with. */
export const appearanceSchema = z.object({
  skin: hex.default('#d9a982'),
  hair: hex.default('#3b2a1e'),
  hairStyle: z.enum(HAIR_STYLES).default('short'),
  facialHair: z.enum(FACIAL_HAIR).default('none'),
  shirt: hex.default('#2f8f83'),
  pants: hex.default('#2c3440'),
  shoes: hex.default('#efeae0'),
  cap: z.boolean().default(false),
  capColor: hex.default('#1f3b73'),
});
export type Appearance = z.infer<typeof appearanceSchema>;

export const DEFAULT_APPEARANCE: Readonly<Appearance> = appearanceSchema.parse({});

/** What the barber charges for each thing changed; a change of cap colour only counts while a cap is worn. */
export const BARBER_FEES: Record<keyof Appearance, number> = {
  hairStyle: 45,
  hair: 60,
  facialHair: 25,
  skin: 150,
  shirt: 80,
  pants: 70,
  shoes: 90,
  cap: 35,
  capColor: 35,
};

export function barberPrice(from: Appearance, to: Appearance): number {
  let total = 0;
  for (const key of Object.keys(BARBER_FEES) as (keyof Appearance)[]) {
    if (key === 'capColor' && !to.cap) continue;
    if (from[key] !== to[key]) total += BARBER_FEES[key];
  }
  return total;
}
