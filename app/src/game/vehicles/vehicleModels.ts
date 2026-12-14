import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ModelPiece } from './ModelPiece.js';
import { scenePieces, tessellate } from './modelPieces.js';
import { VEHICLE_MODELS, type VehicleModelName } from './vehicleModelNames.js';

/** lite is the decimated model for parked and traffic cars, full the model as built, dent the full one split to crumple. */
export type ModelDetail = 'lite' | 'full' | 'dent';

/** The size kit boxes are cut to for denting; the model is split until no edge is longer than this cell's diagonal. */
export const DENT_CELL = 0.42;

const FOLDER = '../../assets/models/vehicles/';
const FILES = import.meta.glob<string>('../../assets/models/vehicles/*.glb', { eager: true, query: '?url', import: 'default' });
const loaded = new Map<string, ModelPiece[]>();
const dented = new Map<VehicleModelName, ModelPiece[]>();
let loading: Promise<void> | null = null;

async function load(file: string) {
  const url = FILES[`${FOLDER}${file}.glb`];
  if (!url) throw new Error(`no model file ${file}.glb`);
  const gltf = await new GLTFLoader().loadAsync(url);
  loaded.set(file, scenePieces(gltf.scene, `${file}.glb`));
}

/** Fetches and parses every vehicle model, full and lite, once; no vehicle can be built before it resolves. */
export function loadVehicleModels(): Promise<void> {
  loading ??= Promise.all(VEHICLE_MODELS.flatMap((name) => [load(name), load(`${name}-lite`)])).then(() => undefined);
  return loading;
}

function piecesOf(file: string): ModelPiece[] {
  const pieces = loaded.get(file);
  if (!pieces) throw new Error(`vehicle model ${file} is not loaded`);
  return pieces;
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
