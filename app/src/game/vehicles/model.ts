import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BodyPart, Finish } from './BodyPart.js';
import type { VehicleSpec } from './VehicleSpec.js';

export type Layer = 'body' | 'glass' | 'headlight' | 'taillight';

const FINISH_COLORS: Partial<Record<Finish, string>> = {
  dark: '#26282b',
  chrome: '#b9bec4',
  cargo: '#e9e6df',
};
const TIRE = new THREE.Color('#1c1d1f');
const HUB = new THREE.Color('#9aa0a6');

export const vehicleMaterials: Record<Layer, THREE.MeshStandardMaterial> = {
  body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 }),
  glass: new THREE.MeshStandardMaterial({ color: '#2a3946', roughness: 0.12, metalness: 0.5 }),
  headlight: new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#fff1c2', emissiveIntensity: 0.4 }),
  taillight: new THREE.MeshStandardMaterial({ color: '#a3201b', emissive: '#ff2a1a', emissiveIntensity: 0.3 }),
};

/** Swapped onto a burnt-out wreck's glass and lights; the body keeps its own scorched vertex colours. */
export const charredMaterial = new THREE.MeshStandardMaterial({ color: '#141312', roughness: 0.95, metalness: 0.1 });

export const CHAR_COLOR = new THREE.Color('#1d1a17');

export function setVehicleNight(night: boolean) {
  vehicleMaterials.headlight.emissiveIntensity = night ? 2 : 0.4;
  vehicleMaterials.taillight.emissiveIntensity = night ? 1.5 : 0.3;
}

const LAYER_OF: Record<Finish, Layer> = {
  paint: 'body',
  dark: 'body',
  chrome: 'body',
  cargo: 'body',
  glass: 'glass',
  headlight: 'headlight',
  taillight: 'taillight',
};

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

/** One wheel centred on its axle, colours baked in, ready to merge or spin. */
export function wheelGeometry(radius: number): THREE.BufferGeometry {
  const tire = colored(new THREE.CylinderGeometry(radius, radius, 0.32, 16).rotateZ(Math.PI / 2), TIRE);
  const hub = colored(new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, 0.34, 10).rotateZ(Math.PI / 2), HUB);
  return mergeGeometries([tire, hub]);
}

function segments(size: number, cell: number): number {
  return cell > 0 ? Math.max(1, Math.round(size / cell)) : 1;
}

/** cell above 0 splits every box into pieces about that size, so the body can be crumpled where it is hit. */
export function partsGeometry(parts: BodyPart[], width: number, paint: string, cell = 0): Partial<Record<Layer, THREE.BufferGeometry>> {
  const paintColor = new THREE.Color(paint);
  const buckets = new Map<Layer, THREE.BufferGeometry[]>();
  for (const part of parts) {
    const [x0, x1] = part.x ?? [-width / 2, width / 2];
    const [w, h, d] = [x1 - x0, part.y[1] - part.y[0], part.z[1] - part.z[0]];
    const geometry = new THREE.BoxGeometry(w, h, d, segments(w, cell), segments(h, cell), segments(d, cell)).translate(
      (x0 + x1) / 2,
      (part.y[0] + part.y[1]) / 2,
      (part.z[0] + part.z[1]) / 2,
    );
    const layer = LAYER_OF[part.finish];
    const shaded = layer === 'body' ? colored(geometry, new THREE.Color(FINISH_COLORS[part.finish] ?? paintColor)) : plain(geometry);
    buckets.set(layer, [...(buckets.get(layer) ?? []), shaded]);
  }
  const merged: Partial<Record<Layer, THREE.BufferGeometry>> = {};
  for (const [layer, list] of buckets) merged[layer] = mergeGeometries(list);
  return merged;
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
export function staticGeometry(spec: VehicleSpec, paint: string, cell = 0): Partial<Record<Layer, THREE.BufferGeometry>> {
  const layers = partsGeometry(spec.parts, spec.width, paint, cell);
  const wheel = wheelGeometry(spec.wheelRadius);
  const wheels = wheelSpots([spec.frontAxle, ...spec.rearAxles], spec.width, spec.wheelRadius).map(([x, y, z]) =>
    wheel.clone().translate(x, y, z),
  );
  layers.body = mergeGeometries([layers.body, ...wheels].filter((g): g is THREE.BufferGeometry => !!g));
  return layers;
}

export function trailerStaticGeometry(spec: VehicleSpec, paint: string, cell = 0): Partial<Record<Layer, THREE.BufferGeometry>> {
  const trailer = spec.trailer;
  if (!trailer) return {};
  const layers = partsGeometry(trailer.parts, trailer.width, paint, cell);
  const wheel = wheelGeometry(trailer.wheelRadius);
  const wheels = wheelSpots(trailer.axles, trailer.width, trailer.wheelRadius).map(([x, y, z]) => wheel.clone().translate(x, y, z));
  layers.body = mergeGeometries([layers.body, ...wheels].filter((g): g is THREE.BufferGeometry => !!g));
  return layers;
}

export function layerMeshes(layers: Partial<Record<Layer, THREE.BufferGeometry>>): THREE.Mesh[] {
  return (Object.entries(layers) as [Layer, THREE.BufferGeometry][]).map(([layer, geometry]) => {
    const mesh = new THREE.Mesh(geometry, vehicleMaterials[layer]);
    mesh.castShadow = layer === 'body' || layer === 'glass';
    mesh.receiveShadow = true;
    return mesh;
  });
}
