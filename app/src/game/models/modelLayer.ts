import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ModelLayerOptions } from './ModelLayerOptions.js';
import { modelScene } from './models.js';

/** Materials named glow or water draw with the game's own lamp and water materials; every other one is solid. */
export type ModelLayer = 'solid' | 'glow' | 'water';

function layerOf(material: THREE.Material): ModelLayer {
  return material.name === 'glow' || material.name === 'water' ? material.name : 'solid';
}

/**
 * A prop or item model's meshes on one layer merged into one geometry, with each material's color as vertex color.
 * Its Sculta source is drawn in game axes, so nothing is turned.
 */
export function modelLayer(file: string, layer: ModelLayer, { parts, colors }: ModelLayerOptions = {}): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [];
  const color = new THREE.Color();
  for (const part of modelScene(file).children) {
    if (parts && !parts.includes(part.name)) continue;
    part.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = child.material as THREE.MeshStandardMaterial;
      if (layerOf(material) !== layer) return;
      color.set(colors?.[material.name] ?? material.color);
      const flat = (child.geometry as THREE.BufferGeometry).toNonIndexed().applyMatrix4(child.matrixWorld);
      const count = flat.getAttribute('position').count;
      const tints = new Float32Array(count * 3);
      for (let n = 0; n < count; n++) color.toArray(tints, n * 3);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', flat.getAttribute('position'));
      geometry.setAttribute('normal', flat.getAttribute('normal'));
      geometry.setAttribute('color', new THREE.BufferAttribute(tints, 3));
      list.push(geometry);
    });
  }
  if (!list.length) throw new Error(`model ${file} has nothing on its ${layer} layer`);
  return mergeGeometries(list);
}
