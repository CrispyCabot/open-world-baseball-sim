import { modelScene } from '../models/models.js';
import type { ModelPiece } from './ModelPiece.js';
import { scenePieces, tessellate } from './modelPieces.js';
import type { VehicleModelName } from './vehicleModelNames.js';

/** lite is the decimated model for parked and traffic cars, full the model as built, dent the full one split to crumple. */
export type ModelDetail = 'lite' | 'full' | 'dent';

/** The size kit boxes are cut to for denting; the model is split until no edge is longer than this cell's diagonal. */
export const DENT_CELL = 0.42;

const pieces = new Map<string, ModelPiece[]>();
const dented = new Map<VehicleModelName, ModelPiece[]>();

function piecesOf(file: string): ModelPiece[] {
  const cached = pieces.get(file);
  if (cached) return cached;
  const made = scenePieces(modelScene(`vehicles/${file}`), `${file}.glb`);
  pieces.set(file, made);
  return made;
}

export function modelPieces(name: VehicleModelName, detail: ModelDetail): readonly ModelPiece[] {
  if (detail === 'lite') return piecesOf(`${name}-lite`);
  if (detail === 'full') return piecesOf(name);
  const cached = dented.get(name);
  if (cached) return cached;
  const split = piecesOf(name).map((piece) => ({ ...piece, geometry: tessellate(piece.geometry, DENT_CELL * Math.SQRT2) }));
  dented.set(name, split);
  return split;
}
