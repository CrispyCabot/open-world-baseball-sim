import type { FoulPoleStyle } from './FoulPoleStyle.js';

/** How the field of play itself is dressed at a stadium tier. */
export interface FieldLook {
  dirt: string;
  /** A skinned dirt infield, or grass with dirt only on the base paths, round the bases and on the mound. */
  infield: 'dirt' | 'grass';
  /** Glowing trim round a grass infield's dirt, or null for none. */
  edgeGlow: string | null;
  fence: string;
  cap: string;
  /** Lights the fence cap and foul poles from inside, or null for plain paint. */
  capGlow: string | null;
  /** A thick padded outfield wall instead of a thin fence. */
  padded: boolean;
  warningTrack: boolean;
  /** Two greens mowed in diagonal stripes over fair territory, or null for plain grass. */
  stripes: [string, string] | null;
  /** The backstop's netting colour and how see-through it is. */
  net: string;
  netOpacity: number;
  backstopBase: string;
  post: string;
  pole: FoulPoleStyle;
}
