import type { GarageSite } from './garages/GarageSite.js';

/** How one game's city is laid out, all drawn from its seed. The classic design is the city every save had before seeds. */
export interface CityDesign {
  /** The seed saved with the game, or null for the classic city. */
  seed: number | null;
  /** City's random streams for the core blocks, the outer rings and the big lots. */
  coreSeed: number;
  outerSeed: number;
  bigLotSeed: number;
  fleetSeed: number;
  /** Salts each building's own seed, which picks its role, its floors and every store inside. */
  buildingSalt: string;
  /** Core blocks built as a few big lots: the dealership's block (one whole-block lot) and the mechanic's. */
  bigLots: readonly { i: number; j: number; widths: number; depths: number }[];
  dealershipBlock: { i: number; j: number };
  mechanicBlock: { i: number; j: number };
  /** Outer-ring blocks that are parking garages instead of buildings. */
  garages: readonly GarageSite[];
}
