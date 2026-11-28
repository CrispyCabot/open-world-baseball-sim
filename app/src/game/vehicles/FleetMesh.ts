import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Layer, layerMeshes } from './model.js';
import type { Vehicle } from './Vehicle.js';

interface Range {
  layer: Layer;
  start: number;
  count: number;
}

/** Every parked vehicle merged into one mesh per material; a vehicle can be cut out when someone drives it away. */
export class FleetMesh {
  readonly group = new THREE.Group();
  private readonly ranges = new Map<Vehicle, Range[]>();
  private readonly meshes = new Map<Layer, THREE.Mesh>();

  constructor(vehicles: readonly Vehicle[]) {
    const parts = new Map<Layer, THREE.BufferGeometry[]>();
    const counts = new Map<Layer, number>();
    for (const vehicle of vehicles) {
      const ranges: Range[] = [];
      for (const layers of vehicle.bakedLayers()) {
        for (const [layer, geometry] of Object.entries(layers) as [Layer, THREE.BufferGeometry][]) {
          const start = counts.get(layer) ?? 0;
          const count = geometry.getAttribute('position').count;
          ranges.push({ layer, start, count });
          counts.set(layer, start + count);
          parts.set(layer, [...(parts.get(layer) ?? []), geometry]);
        }
      }
      this.ranges.set(vehicle, ranges);
    }
    const merged: Partial<Record<Layer, THREE.BufferGeometry>> = {};
    for (const [layer, list] of parts) merged[layer] = mergeGeometries(list);
    for (const mesh of layerMeshes(merged)) {
      const layer = (Object.keys(merged) as Layer[]).find((key) => merged[key] === mesh.geometry);
      if (layer) this.meshes.set(layer, mesh);
      this.group.add(mesh);
    }
  }

  remove(vehicle: Vehicle) {
    for (const { layer, start, count } of this.ranges.get(vehicle) ?? []) {
      const position = this.meshes.get(layer)?.geometry.getAttribute('position');
      if (!(position instanceof THREE.BufferAttribute)) continue;
      (position.array as Float32Array).fill(0, start * 3, (start + count) * 3);
      position.needsUpdate = true;
    }
    this.ranges.delete(vehicle);
  }
}
