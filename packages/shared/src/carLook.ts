import { z } from 'zod';

export const PAINT_FINISHES = ['standard', 'gloss', 'matte', 'metallic'] as const;
export type PaintFinish = (typeof PAINT_FINISHES)[number];
export const SPOILERS = ['none', 'lip', 'wing', 'tall'] as const;
export const FRONT_KITS = ['stock', 'splitter', 'bullBar'] as const;
export const HOOD_KITS = ['none', 'scoop', 'twin'] as const;
export const WHEEL_STYLES = ['stock', 'sport', 'classic'] as const;
export const TINTS = ['none', 'light', 'dark', 'limo'] as const;
export const RIDE_HEIGHTS = ['slammed', 'low', 'stock', 'raised', 'lifted'] as const;

export const CAR_LOOK_NAMES = {
  finish: { standard: 'Factory', gloss: 'Gloss', matte: 'Matte', metallic: 'Metallic' },
  spoiler: { none: 'None', lip: 'Lip', wing: 'Wing', tall: 'Tall wing' },
  front: { stock: 'Stock', splitter: 'Splitter', bullBar: 'Bull bar' },
  hood: { none: 'None', scoop: 'Scoop', twin: 'Twin scoops' },
  wheels: { stock: 'Stock', sport: 'Sport spokes', classic: 'Classic hubs' },
  tint: { none: 'Clear', light: 'Light', dark: 'Dark', limo: 'Limo' },
  ride: { slammed: 'Slammed', low: 'Lowered', stock: 'Stock', raised: 'Raised', lifted: 'Lifted' },
} as const;

export const CAR_PAINTS = ['#c8423a', '#e07a2e', '#f2c230', '#9fe01f', '#3f8f3a', '#2f8f83', '#2f6db3', '#1f3b73', '#7a4fa8', '#d65a8a', '#e9e6df', '#9aa0a6', '#26282b', '#111214'] as const;
export const ACCENT_COLORS = ['#111214', '#e9e6df', '#b9bec4', '#c8423a', '#f2c230', '#2f6db3', '#9fe01f', '#d65a8a'] as const;
export const RIM_COLORS = ['#c5cad0', '#26282b', '#d4a92f', '#c8423a', '#2f6db3', '#e9e6df'] as const;
export const GLOW_COLORS = ['#5ff3ff', '#ff3fd4', '#7cff5f', '#ff5a2a', '#8a6bff', '#ffffff'] as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** How the player has done up one of their cars; null colours keep the factory ones. */
export const carLookSchema = z.object({
  paint: hex.nullable().default(null),
  finish: z.enum(PAINT_FINISHES).default('standard'),
  accent: hex.nullable().default(null),
  spoiler: z.enum(SPOILERS).default('none'),
  front: z.enum(FRONT_KITS).default('stock'),
  skirts: z.boolean().default(false),
  hood: z.enum(HOOD_KITS).default('none'),
  wheels: z.enum(WHEEL_STYLES).default('stock'),
  rim: hex.nullable().default(null),
  tint: z.enum(TINTS).default('none'),
  ride: z.enum(RIDE_HEIGHTS).default('stock'),
  underglow: hex.nullable().default(null),
});
export type CarLook = z.infer<typeof carLookSchema>;

export const DEFAULT_CAR_LOOK: Readonly<CarLook> = carLookSchema.parse({});

/** What the mechanic charges for each thing changed on a car. */
export const CAR_LOOK_FEES: Record<keyof CarLook, number> = {
  paint: 1_200,
  finish: 800,
  accent: 500,
  spoiler: 900,
  front: 1_100,
  skirts: 700,
  hood: 600,
  wheels: 1_500,
  rim: 300,
  tint: 250,
  ride: 600,
  underglow: 900,
};

/** The owner of the mechanic pays this share of the fees. */
export const CAR_LOOK_OWNER_SHARE = 0.5;

export function carLookPrice(from: CarLook, to: CarLook, owner: boolean): number {
  let total = 0;
  for (const key of Object.keys(CAR_LOOK_FEES) as (keyof CarLook)[]) if (from[key] !== to[key]) total += CAR_LOOK_FEES[key];
  return Math.ceil(total * (owner ? CAR_LOOK_OWNER_SHARE : 1));
}
