/** Which way the people in a stand look. */
export type Facing = 'x+' | 'x-' | 'z+' | 'z-';

export type ScoreboardStyle = 'simple' | 'proper' | 'video' | 'jumbo' | 'hologram';

/** One part of a tier's stadium, in field space (metres from home plate, +Z to centre field, +X to third base). */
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
  | { kind: 'deck'; from: [number, number]; to: [number, number]; depth: number; height: number }
  | { kind: 'scoreboard'; x: number; z: number; width: number; height: number; raise: number; style: ScoreboardStyle }
  | { kind: 'building'; x0: number; x1: number; z0: number; z1: number; height: number; raise?: number; sign?: string; signFacing?: Facing }
  | { kind: 'ground'; x0: number; x1: number; z0: number; z1: number; surface: 'plaza' | 'lawn' | 'parking' }
  | { kind: 'arch'; x: number; z: number; width: number; text: string }
  | { kind: 'halo'; radius: number; height: number; z: number }
  | { kind: 'rocket'; x: number; z: number };
