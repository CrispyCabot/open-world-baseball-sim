import type * as THREE from 'three';
import type { ModelMaterial } from './modelMaterials.js';

/** Every mesh of a vehicle model that shares one material, merged in vehicle space with positions and normals only. */
export interface ModelPiece {
  material: ModelMaterial;
  /** The material's own color, in three's linear working color space. */
  color: THREE.Color;
  geometry: THREE.BufferGeometry;
}
