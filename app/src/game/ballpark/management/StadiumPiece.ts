import type { ConcessionSign } from '@owbs/shared';

/** Which way the people in a stand look. */
export type Facing = 'x+' | 'x-' | 'z+' | 'z-';

export type ScoreboardStyle = 'simple' | 'proper' | 'video' | 'jumbo' | 'hologram';

/** One part of a tier's stadium, in field space (metres from home plate, +Z to center field, +X to third base). */
export type StadiumPiece =
  | {
      kind: 'stand';
      x0: number;
      x1: number;
      z0: number;
      z1: number;
      facing: Facing;
      rows: number;
      base: number;
      rise: number;
      roof: boolean;
      /** Spans along the stand's length left open, such as the entrance behind home. */
      gaps?: [number, number][];
    }
  | {
      kind: 'seats';
      /** The front edge of the seats; they rise away from home plate behind it. */
      from: [number, number];
      to: [number, number];
      depth: number;
      rows: number;
      base: number;
      rise: number;
      roof: boolean;
    }
  /** A concourse slab, with a rail along its back edge over `rails` (metres along it from `from`). */
  | { kind: 'deck'; from: [number, number]; to: [number, number]; depth: number; height: number; rails?: [number, number][] }
  | { kind: 'scoreboard'; x: number; z: number; width: number; height: number; raise: number; style: ScoreboardStyle }
  | { kind: 'building'; x0: number; x1: number; z0: number; z1: number; height: number; raise?: number; sign?: string; signFacing?: Facing }
  /** A walk-in building with its door in the middle of its z0 face; the hall of fame. */
  | { kind: 'hall'; x0: number; x1: number; z0: number; z1: number; height: number; sign: string }
  | { kind: 'ground'; x0: number; x1: number; z0: number; z1: number; surface: 'plaza' | 'lawn' | 'parking' }
  /** A gate arch spanning along X, or turned about Y by `turn` to face a stair or a path. */
  | { kind: 'arch'; x: number; z: number; width: number; text: string; turn?: number }
  /**
   * A flight from its foot at (x, z) climbing toward the heading `turn` to `height`, ending in a landing `landing` long
   * with a parapet on its `guard` side (1 is the flight's own +X, the side with a drop).
   */
  | { kind: 'stairs'; x: number; z: number; turn: number; width: number; height: number; landing: number; guard: 1 | -1 }
  /** A concession stand standing at height y, its counter facing the heading `turn`; `spot` keeps its saved state across tiers. */
  | { kind: 'stall'; spot: string; x: number; z: number; turn: number; y: number; text: ConcessionSign }
  | { kind: 'halo'; radius: number; height: number; z: number }
  /** The launch pad, with glowing guide lines from its north edge to field z `path`. */
  | { kind: 'rocket'; x: number; z: number; path?: number };
