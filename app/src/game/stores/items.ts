import type { StoreKind } from '@owbs/shared';
import * as THREE from 'three';
import { modelLayer } from '../models/modelLayer.js';

/** Every item model faces +z with its back on z = 0, so it hangs flat against a wall slot. */
const cache = new Map<string, THREE.BufferGeometry>();

export function itemGeometry(kind: StoreKind, index: number): THREE.BufferGeometry {
  const file = `items/${kind}${index}`;
  const found = cache.get(file);
  if (found) return found;
  const geometry = modelLayer(file, 'solid');
  cache.set(file, geometry);
  return geometry;
}

export const itemMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.06 });
export const jewelMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.75, emissive: '#ffffff', emissiveIntensity: 0.12 });
