import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function slice(geometry: THREE.BufferGeometry, start: number, count: number): THREE.BufferGeometry {
  const part = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const size = attribute.itemSize;
    part.setAttribute(name, new THREE.BufferAttribute(attribute.array.slice(start * size, (start + count) * size), size));
  }
  return part;
}

/** Merges every plain mesh under root into one mesh per material, so a static scene costs a few draw calls. */
export function bake(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const local = new THREE.Matrix4();
  const buckets = new Map<string, { material: THREE.Material; castShadow: boolean; parts: THREE.BufferGeometry[] }>();
  const baked: THREE.Mesh[] = [];

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh) return;
    baked.push(object);
    const geometry = (object.geometry as THREE.BufferGeometry).clone().applyMatrix4(local.multiplyMatrices(toRoot, object.matrixWorld));
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const pieces: [THREE.Material, THREE.BufferGeometry][] = Array.isArray(object.material)
      ? geometry.groups.flatMap((group) => {
          const material = (object.material as THREE.Material[])[group.materialIndex ?? 0];
          return material ? [[material, slice(flat, group.start, group.count)] as [THREE.Material, THREE.BufferGeometry]] : [];
        })
      : [[object.material as THREE.Material, flat]];
    for (const [material, part] of pieces) {
      const key = `${material.uuid}:${object.castShadow}`;
      const bucket = buckets.get(key) ?? { material, castShadow: object.castShadow, parts: [] };
      bucket.parts.push(part);
      buckets.set(key, bucket);
    }
  });

  for (const mesh of baked) mesh.removeFromParent();
  for (const { material, castShadow, parts } of buckets.values()) {
    const merged = mergeGeometries(parts);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}
