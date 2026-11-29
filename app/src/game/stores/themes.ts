import type { StoreKind } from '@owbs/shared';
import type { StoreTheme } from './StoreTheme.js';

/** Bare and bright, then warm wood, then a navy boutique, then a black and gold flagship. */
export const TIER_THEMES: readonly StoreTheme[] = [
  { wall: '#e4e1da', floor: '#b9b4aa', trim: '#9aa3ab', shelf: '#c9c3bb', counter: '#8f969d', glow: 0.16 },
  { wall: '#efe2cc', floor: '#a87442', trim: '#7a4a26', shelf: '#c99a62', counter: '#8d6a3f', glow: 0.2 },
  { wall: '#2d3b56', floor: '#d8d4ca', trim: '#d4a92f', shelf: '#e9e6df', counter: '#1f2a3f', glow: 0.24 },
  { wall: '#1d1c22', floor: '#efece6', trim: '#e7c25b', shelf: '#2a2830', counter: '#e7c25b', glow: 0.28 },
];

export const KIND_ACCENTS: Record<StoreKind, string> = {
  glove: '#b5793f',
  bat: '#2f6db3',
  grocery: '#3d8a3d',
  jewelry: '#7b4fa0',
  car: '#c8423a',
  pizza: '#c8302a',
  mechanic: '#e1a93c',
  barber: '#c8102e',
  gym: '#c0563f',
  cages: '#c58a2b',
};
