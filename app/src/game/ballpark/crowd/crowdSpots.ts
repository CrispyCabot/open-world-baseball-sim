import type { StadiumPiece } from '../management/StadiumPiece.js';
import { seatAxes, spans } from '../management/stadium.js';
import type { CrowdSpot } from './CrowdSpot.js';

type Piece<K extends StadiumPiece['kind']> = Extract<StadiumPiece, { kind: K }>;

/** Room for one fan along a row. */
export const SEAT_SPACING = 0.62;
/** How far back from a row's front edge a fan sits, and how high its seat is above the riser. */
const SIT_BACK = 0.42;
const SEAT_TOP = 0.14;
const ROW_MARGIN = 0.35;
const HEADINGS = { 'x+': Math.PI / 2, 'x-': -Math.PI / 2, 'z+': 0, 'z-': Math.PI } as const;

function along(from: number, to: number): number[] {
  const count = Math.floor((to - from - ROW_MARGIN * 2) / SEAT_SPACING) + 1;
  if (count <= 0) return [];
  const start = (from + to) / 2 - ((count - 1) * SEAT_SPACING) / 2;
  return Array.from({ length: count }, (_, n) => start + n * SEAT_SPACING);
}

function seatRows(piece: Piece<'seats'>, into: CrowdSpot[]) {
  const axes = seatAxes(piece.from, piece.to);
  const cos = Math.cos(axes.turn);
  const sin = Math.sin(axes.turn);
  const row = piece.depth / piece.rows;
  const heading = axes.turn + Math.PI;
  for (let k = 0; k < piece.rows; k++) {
    const lz = k * row + SIT_BACK;
    const y = piece.base + k * piece.rise + SEAT_TOP;
    for (const lx of along(0, axes.length)) into.push({ x: axes.x + lx * cos + lz * sin, y, z: axes.z - lx * sin + lz * cos, heading });
  }
}

function standRows(piece: Piece<'stand'>, into: CrowdSpot[]) {
  const acrossZ = piece.facing === 'z+' || piece.facing === 'z-';
  const [d0, d1] = acrossZ ? [piece.z0, piece.z1] : [piece.x0, piece.x1];
  const [l0, l1] = acrossZ ? [piece.x0, piece.x1] : [piece.z0, piece.z1];
  const frontLow = piece.facing === 'x-' || piece.facing === 'z-';
  const depth = (d1 - d0) / piece.rows;
  const heading = HEADINGS[piece.facing];
  for (const [s0, s1] of spans(l0, l1, piece.gaps)) {
    for (let k = 0; k < piece.rows; k++) {
      const d = frontLow ? d0 + k * depth + SIT_BACK : d1 - k * depth - SIT_BACK;
      const y = piece.base + k * piece.rise + SEAT_TOP;
      for (const s of along(s0, s1)) into.push(acrossZ ? { x: s, y, z: d, heading } : { x: d, y, z: s, heading });
    }
  }
}

/** A seated fan's height from the seat to the top of the head, with a little room over it. */
const HEADROOM = 0.95;

/** Every seat in a tier's stands and bleachers, one fan to a seat, facing the field, leaving out seats a press box sits over. */
export function seatSpots(pieces: readonly StadiumPiece[]): CrowdSpot[] {
  const spots: CrowdSpot[] = [];
  for (const piece of pieces) {
    if (piece.kind === 'seats') seatRows(piece, spots);
    else if (piece.kind === 'stand') standRows(piece, spots);
  }
  const overhead = pieces.filter((piece): piece is Piece<'building'> => piece.kind === 'building');
  return spots.filter((spot) => !overhead.some((box) => spot.x > box.x0 - 0.3 && spot.x < box.x1 + 0.3 && spot.z > box.z0 - 0.3 && spot.z < box.z1 + 0.3 && spot.y + HEADROOM > (box.raise ?? 0)));
}

/** A park with no seats gets a few fans standing behind the backstop, clear of the entrance gap. */
export function railSpots(): CrowdSpot[] {
  const spots: CrowdSpot[] = [];
  for (const z of [-13.3, -14.2]) for (const x of along(-9.5, 7.5)) spots.push({ x: x + (z < -14 ? SEAT_SPACING / 2 : 0), y: 0, z, heading: 0 });
  return spots;
}
