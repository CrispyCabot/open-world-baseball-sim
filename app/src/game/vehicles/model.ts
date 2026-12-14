import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEFAULT_CAR_LOOK, type CarLook, type PaintFinish } from '@owbs/shared';
import type { BodyPart, Finish } from './BodyPart.js';
import { addOnParts, glassTint, rideLift, sportWheels } from './carStyle.js';
import type { ModelPiece } from './ModelPiece.js';
import type { VehicleModelName } from './vehicleModelNames.js';
import { DENT_CELL, type ModelDetail, modelPieces } from './vehicleModels.js';
import type { VehicleSpec } from './VehicleSpec.js';

export type Layer = 'body' | 'glass' | 'headlight' | 'taillight' | 'glow';
type Pieces = [Layer, THREE.BufferGeometry][];

const FINISH_COLORS: Partial<Record<Finish, string>> = {
  dark: '#26282b',
  chrome: '#b9bec4',
  cargo: '#e9e6df',
  glass: '#2a3946',
  glow: '#d8fbff',
};
const TIRE = new THREE.Color('#1c1d1f');
const HUB = new THREE.Color('#9aa0a6');
const RIM = new THREE.Color('#25272b');
const SPOKE = new THREE.Color('#c5cad0');
const DISC = new THREE.Color('#7b7f85');
const CALIPER = new THREE.Color('#d7261e');
const SPOKES = 5;
const BLACK = new THREE.Color('#000000');

export const vehicleMaterials = {
  body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 }),
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.5 }),
  headlight: new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#fff1c2', emissiveIntensity: 0.4 }),
  taillight: new THREE.MeshStandardMaterial({ color: '#a3201b', emissive: '#ff2a1a', emissiveIntensity: 0.3 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
} satisfies Record<Layer, THREE.Material>;

/** The body layer in each paint finish; one material per finish keeps every car of a finish in one shader. */
export const bodyMaterials: Record<PaintFinish, THREE.MeshStandardMaterial> = {
  standard: vehicleMaterials.body,
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.3 }),
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 }),
  metallic: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.8 }),
};
const BODY_MATERIALS: ReadonlySet<THREE.Material> = new Set(Object.values(bodyMaterials));

export function isBodyMaterial(material: THREE.Material | THREE.Material[]): boolean {
  return !Array.isArray(material) && BODY_MATERIALS.has(material);
}

/** Swapped onto a burnt-out wreck's glass and lights; the body keeps its own scorched vertex colours. */
export const charredMaterial = new THREE.MeshStandardMaterial({ color: '#141312', roughness: 0.95, metalness: 0.1 });

export const CHAR_COLOR = new THREE.Color('#1d1a17');

export function setVehicleDarkness(darkness: number) {
  vehicleMaterials.headlight.emissiveIntensity = 0.4 + 1.6 * darkness;
  vehicleMaterials.taillight.emissiveIntensity = 0.3 + 1.2 * darkness;
}

const LAYER_OF: Record<Finish, Layer> = {
  paint: 'body',
  dark: 'body',
  chrome: 'body',
  cargo: 'body',
  glass: 'glass',
  headlight: 'headlight',
  taillight: 'taillight',
  glow: 'glow',
};

const SHADED: ReadonlySet<Layer> = new Set<Layer>(['body', 'glass', 'glow']);

function colored(geometry: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const count = flat.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  flat.deleteAttribute('uv');
  return flat;
}

function plain(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  return flat;
}

/** One wheel centered on its axle, colors baked in, ready to merge or spin; a lite one has fewer sides. */
export function wheelGeometry(radius: number, sport = false, rim: string | null = null, lite = false): THREE.BufferGeometry {
  if (sport) return sportWheelGeometry(radius, rim ? new THREE.Color(rim) : SPOKE);
  const tire = colored(new THREE.CylinderGeometry(radius, radius, 0.32, lite ? 10 : 16).rotateZ(Math.PI / 2), TIRE);
  const hub = colored(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, 0.34, lite ? 6 : 10).rotateZ(Math.PI / 2), rim ? new THREE.Color(rim) : HUB);
  return mergeGeometries([tire, hub]);
}

/** A hollow tyre round a recessed rim with five spokes, so the brake behind them shows through. */
function sportWheelGeometry(radius: number, spoke: THREE.Color): THREE.BufferGeometry {
  const half = 0.17;
  const pieces = [
    colored(new THREE.CylinderGeometry(radius, radius, half * 2, 28, 1, true).rotateZ(Math.PI / 2), TIRE),
    colored(new THREE.CylinderGeometry(radius * 0.74, radius * 0.74, 0.12, 24).rotateZ(Math.PI / 2), RIM),
  ];
  for (const side of [-1, 1]) {
    const face = (geometry: THREE.BufferGeometry, x: number, color: THREE.Color) =>
      pieces.push(colored(geometry.rotateY((side * Math.PI) / 2).translate(side * x, 0, 0), color));
    face(new THREE.RingGeometry(radius * 0.74, radius, 28), half, TIRE);
    face(new THREE.RingGeometry(radius * 0.65, radius * 0.74, 28), half + 0.004, spoke);
    for (let n = 0; n < SPOKES; n++) {
      const bar = new THREE.BoxGeometry(0.025, radius * 0.6, 0.07).translate(0, radius * 0.35, 0).rotateX((n * Math.PI * 2) / SPOKES);
      pieces.push(colored(bar.translate(side * (half - 0.005), 0, 0), spoke));
    }
    pieces.push(colored(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12).rotateZ(Math.PI / 2).translate(side * (half - 0.003), 0, 0), spoke));
  }
  return mergeGeometries(pieces);
}

/** The disc and caliper inside a sport wheel on the given side (-1 left, 1 right); they steer but never spin. */
export function brakeGeometry(radius: number, side: number): THREE.BufferGeometry {
  const disc = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.02, 24).rotateZ(Math.PI / 2).translate(side * 0.085, 0, 0);
  const caliper = new THREE.BoxGeometry(0.05, radius * 0.36, radius * 0.3).translate(0, radius * 0.44, 0).rotateX(-0.9).translate(side * 0.12, 0, 0);
  return mergeGeometries([colored(disc, DISC), colored(caliper, CALIPER)]);
}

/** Moves a box's vertices so its top face spans topZ and topX, blending down to the bottom face. */
function taper(geometry: THREE.BufferGeometry, part: BodyPart, x0: number, x1: number) {
  const position = geometry.getAttribute('position');
  const [y0, y1] = part.y;
  const [z0, z1] = part.z;
  const [tz0, tz1] = part.topZ ?? part.z;
  const [tx0, tx1] = part.topX ?? [x0, x1];
  for (let i = 0; i < position.count; i++) {
    const t = (position.getY(i) - y0) / (y1 - y0);
    const u = (position.getZ(i) - z0) / (z1 - z0);
    const v = (position.getX(i) - x0) / (x1 - x0);
    const front = THREE.MathUtils.lerp(z0, tz0, t);
    const left = THREE.MathUtils.lerp(x0, tx0, t);
    position.setZ(i, front + u * (THREE.MathUtils.lerp(z1, tz1, t) - front));
    position.setX(i, left + v * (THREE.MathUtils.lerp(x1, tx1, t) - left));
  }
  geometry.computeVertexNormals();
}

function segments(size: number, cell: number): number {
  return cell > 0 ? Math.max(1, Math.round(size / cell)) : 1;
}

/** cell above 0 splits every box into pieces about that size, so the body can be crumpled where it is hit. */
function partPieces(parts: BodyPart[], width: number, paint: THREE.Color, cell: number): Pieces {
  return parts.map((part) => {
    const [x0, x1] = part.x ?? [-width / 2, width / 2];
    const [w, h, d] = [x1 - x0, part.y[1] - part.y[0], part.z[1] - part.z[0]];
    const geometry = new THREE.BoxGeometry(w, h, d, segments(w, cell), segments(h, cell), segments(d, cell)).translate(
      (x0 + x1) / 2,
      (part.y[0] + part.y[1]) / 2,
      (part.z[0] + part.z[1]) / 2,
    );
    if (part.topZ || part.topX) taper(geometry, part, x0, x1);
    const layer = LAYER_OF[part.finish];
    const color = part.color ?? FINISH_COLORS[part.finish];
    return [layer, SHADED.has(layer) ? colored(geometry, color ? new THREE.Color(color) : paint) : plain(geometry)];
  });
}

function pieceColor(piece: ModelPiece, paint: THREE.Color, look: CarLook): THREE.Color {
  if (piece.material === 'paint') return paint;
  if (piece.material === 'dark' && look.accent) return new THREE.Color(look.accent);
  if (piece.material === 'glass') return piece.color.clone().lerp(BLACK, glassTint(look));
  return piece.color;
}

/** A model in the look: the paint on paint, the accent on dark, the glass tinted, fixed panels in their own color, raised or lowered to the ride height. */
function modelLayers(model: VehicleModelName, paint: THREE.Color, look: CarLook, detail: ModelDetail): Pieces {
  const lift = rideLift(look);
  return modelPieces(model, detail).map((piece) => {
    const layer = piece.material === 'fixed' ? 'body' : LAYER_OF[piece.material];
    const geometry = piece.geometry.clone().translate(0, lift, 0);
    return [layer, SHADED.has(layer) ? colored(geometry, pieceColor(piece, paint, look)) : geometry];
  });
}

function merged(pieces: Pieces): Partial<Record<Layer, THREE.BufferGeometry>> {
  const buckets = new Map<Layer, THREE.BufferGeometry[]>();
  for (const [layer, geometry] of pieces) buckets.set(layer, [...(buckets.get(layer) ?? []), geometry]);
  const layers: Partial<Record<Layer, THREE.BufferGeometry>> = {};
  for (const [layer, list] of buckets) layers[layer] = mergeGeometries(list);
  return layers;
}

/** The body as the player has done it up: the model in the look with the box-built kit and underglow on top. */
export function bodyGeometry(spec: VehicleSpec, paint: string, look: CarLook, detail: ModelDetail): Partial<Record<Layer, THREE.BufferGeometry>> {
  const color = new THREE.Color(look.paint ?? paint);
  const cell = detail === 'dent' ? DENT_CELL : 0;
  return merged([...modelLayers(spec.model, color, look, detail), ...partPieces(addOnParts(spec, look), spec.width, color, cell)]);
}

/** Wheel positions in vehicle space: [x, y, z] for each wheel. */
export function wheelSpots(axles: number[], width: number, radius: number): [number, number, number][] {
  const x = width / 2 - 0.2;
  return axles.flatMap((z) => [
    [-x, radius, z],
    [x, radius, z],
  ]);
}

/** Every layer of a vehicle with its wheels merged in, for parked or background vehicles that never animate. */
export function staticGeometry(spec: VehicleSpec, paint: string, look: CarLook, detail: ModelDetail): Partial<Record<Layer, THREE.BufferGeometry>> {
  const layers = bodyGeometry(spec, paint, look, detail);
  const sport = sportWheels(spec, look);
  const wheel = wheelGeometry(spec.wheelRadius, sport, look.rim, detail === 'lite');
  const wheels = wheelSpots([spec.frontAxle, ...spec.rearAxles], spec.width, spec.wheelRadius).flatMap(([x, y, z]) => [
    wheel.clone().translate(x, y, z),
    ...(sport ? [brakeGeometry(spec.wheelRadius, Math.sign(x)).translate(x, y, z)] : []),
  ]);
  layers.body = mergeGeometries([layers.body, ...wheels].filter((g): g is THREE.BufferGeometry => !!g));
  return layers;
}

export function trailerStaticGeometry(spec: VehicleSpec, paint: string, detail: ModelDetail): Partial<Record<Layer, THREE.BufferGeometry>> {
  const trailer = spec.trailer;
  if (!trailer) return {};
  const layers = merged(modelLayers(trailer.model, new THREE.Color(paint), DEFAULT_CAR_LOOK, detail));
  const wheel = wheelGeometry(trailer.wheelRadius, false, null, detail === 'lite');
  const wheels = wheelSpots(trailer.axles, trailer.width, trailer.wheelRadius).map(([x, y, z]) => wheel.clone().translate(x, y, z));
  layers.body = mergeGeometries([layers.body, ...wheels].filter((g): g is THREE.BufferGeometry => !!g));
  return layers;
}

export function layerMeshes(layers: Partial<Record<Layer, THREE.BufferGeometry>>, finish: PaintFinish = 'standard'): THREE.Mesh[] {
  return (Object.entries(layers) as [Layer, THREE.BufferGeometry][]).map(([layer, geometry]) => {
    const mesh = new THREE.Mesh(geometry, layer === 'body' ? bodyMaterials[finish] : vehicleMaterials[layer]);
    mesh.castShadow = layer === 'body' || layer === 'glass';
    mesh.receiveShadow = true;
    return mesh;
  });
}
