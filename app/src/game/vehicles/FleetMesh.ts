import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CITY_HALF } from '../layout.js';
import { type Layer, layerMeshes } from './model.js';
import type { Vehicle } from './Vehicle.js';

interface Range {
  layer: Layer;
  start: number;
  count: number;
}

/** Parked vehicles are merged per patch of this many patches a side, so the camera and sun shadow can skip far patches. */
const PATCHES = 3;
const PATCH_SIZE = (CITY_HALF * 2) / PATCHES;

function patchOf(vehicle: Vehicle): string {
  const cell = (along: number) => THREE.MathUtils.clamp(Math.floor((along + CITY_HALF) / PATCH_SIZE), 0, PATCHES - 1);
  return `${cell(vehicle.x)},${cell(vehicle.z)}`;
}

/** Every parked vehicle merged into one mesh per material and patch; a vehicle can be cut out when someone drives it away. */
export class FleetMesh {
  readonly group = new THREE.Group();
  private readonly ranges = new Map<Vehicle, Range[]>();
  private readonly meshes = new Map<Vehicle, Map<Layer, THREE.Mesh>>();

  constructor(vehicles: readonly Vehicle[]) {
    const patches = new Map<string, Vehicle[]>();
    for (const vehicle of vehicles) {
      const key = patchOf(vehicle);
      patches.set(key, [...(patches.get(key) ?? []), vehicle]);
    }
    for (const patch of patches.values()) this.merge(patch);
  }

  private merge(vehicles: readonly Vehicle[]) {
    const parts = new Map<Layer, THREE.BufferGeometry[]>();
    const counts = new Map<Layer, number>();
    const meshes = new Map<Layer, THREE.Mesh>();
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
      this.meshes.set(vehicle, meshes);
    }
    const merged: Partial<Record<Layer, THREE.BufferGeometry>> = {};
    for (const [layer, list] of parts) merged[layer] = mergeGeometries(list);
    for (const mesh of layerMeshes(merged)) {
      const layer = (Object.keys(merged) as Layer[]).find((key) => merged[key] === mesh.geometry);
      if (layer) meshes.set(layer, mesh);
      this.group.add(mesh);
    }
  }

  remove(vehicle: Vehicle) {
    for (const { layer, start, count } of this.ranges.get(vehicle) ?? []) {
      const position = this.meshes.get(vehicle)?.get(layer)?.geometry.getAttribute('position');
      if (!(position instanceof THREE.BufferAttribute)) continue;
      (position.array as Float32Array).fill(0, start * 3, (start + count) * 3);
      position.needsUpdate = true;
    }
    this.ranges.delete(vehicle);
    this.meshes.delete(vehicle);
  }
}
