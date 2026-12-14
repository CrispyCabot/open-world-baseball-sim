import type * as THREE from 'three';

export interface ModelLayerOptions {
  /** Only these top-level parts of the model. */
  parts?: readonly string[];
  /** Colors that replace a material's own, by material name. */
  colors?: Readonly<Record<string, THREE.ColorRepresentation>>;
}
