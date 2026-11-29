import type { FacadeKind } from './facades.js';
import type { FacadePalette } from './FacadePalette.js';

/** One way of building a facade, its palettes and the building heights it suits. */
export interface FacadeStyle {
  kind: FacadeKind;
  palettes: readonly FacadePalette[];
  /** How often it is picked for low (under 12 m), mid and tall (over 30 m) buildings. */
  weights: readonly [low: number, mid: number, tall: number];
  roughness: number;
}
