import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AVATAR_BONES } from './AvatarBone.js';
import { AVATAR_REGIONS, type AvatarRegion } from './AvatarRegion.js';
import type { BodyPart } from './BodyPart.js';

const KEPT = new Set(['position', 'normal']);

/**
 * Merges the parts into one skinned geometry: each part moves from its bone's rest pose into the figure's space and
 * follows that bone alone. Returns the geometry and the region of every vertex, for recolouring.
 */
export function skinParts(parts: readonly BodyPart[], rest: readonly THREE.Matrix4[]): { geometry: THREE.BufferGeometry; regions: Uint8Array } {
  const pieces: THREE.BufferGeometry[] = [];
  const regions: number[] = [];
  for (const { bone, region, geometry, overrides } of parts) {
    const index = AVATAR_BONES.indexOf(bone);
    const piece = geometry.index ? geometry : geometry.setIndex([...Array(geometry.getAttribute('position').count).keys()]);
    for (const name of Object.keys(piece.attributes)) if (!KEPT.has(name)) piece.deleteAttribute(name);
    piece.applyMatrix4(rest[index] ?? new THREE.Matrix4());
    const count = piece.getAttribute('position').count;
    const skinIndex = new Uint16Array(count * 4);
    const skinWeight = new Float32Array(count * 4);
    const own = AVATAR_REGIONS.indexOf(region);
    const other = overrides ? AVATAR_REGIONS.indexOf(overrides.region) : own;
    for (let n = 0; n < count; n++) {
      skinIndex[n * 4] = index;
      skinWeight[n * 4] = 1;
      regions.push(overrides?.vertices.has(n) ? other : own);
    }
    piece.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
    piece.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
    pieces.push(piece);
  }
  const geometry = mergeGeometries(pieces) ?? new THREE.BufferGeometry();
  for (const piece of pieces) piece.dispose();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(regions.length * 3), 3));
  return { geometry, regions: Uint8Array.from(regions) };
}

/** Writes each vertex's region colour into the geometry. */
export function paintRegions(geometry: THREE.BufferGeometry, regions: Uint8Array, colors: Readonly<Record<AvatarRegion, THREE.Color>>) {
  const attribute = geometry.getAttribute('color');
  const array = attribute.array as Float32Array;
  const palette = AVATAR_REGIONS.map((region) => colors[region]);
  for (let n = 0; n < regions.length; n++) {
    const color = palette[regions[n] ?? 0];
    if (!color) continue;
    array[n * 3] = color.r;
    array[n * 3 + 1] = color.g;
    array[n * 3 + 2] = color.b;
  }
  attribute.needsUpdate = true;
}
