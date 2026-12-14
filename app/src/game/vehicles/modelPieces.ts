import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MODEL_MATERIALS, type ModelMaterial } from './modelMaterials.js';
import type { ModelPiece } from './ModelPiece.js';

/** Sculta exports y up with the front along +x; vehicle space has the front along +z and the left side along +x. */
const TO_VEHICLE = new THREE.Matrix4().makeRotationY(-Math.PI / 2);

type Corner = [number, number, number, number, number, number];

function isModelMaterial(name: string): name is ModelMaterial {
  return (MODEL_MATERIALS as readonly string[]).includes(name);
}

/** A parsed model's meshes merged per material, in vehicle space; every material must be named after a finish or fixed. */
export function scenePieces(scene: THREE.Object3D, file: string): ModelPiece[] {
  const groups = new Map<THREE.MeshStandardMaterial, THREE.BufferGeometry[]>();
  scene.updateMatrixWorld(true);
  scene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const material = child.material as THREE.MeshStandardMaterial;
    const flat = (child.geometry as THREE.BufferGeometry).toNonIndexed().applyMatrix4(child.matrixWorld).applyMatrix4(TO_VEHICLE);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', flat.getAttribute('position'));
    geometry.setAttribute('normal', flat.getAttribute('normal'));
    groups.set(material, [...(groups.get(material) ?? []), geometry]);
  });
  return [...groups].map(([material, list]) => {
    if (!isModelMaterial(material.name)) throw new Error(`${file}: material "${material.name}" is not a model material`);
    return { material: material.name, color: material.color.clone(), geometry: mergeGeometries(list) };
  });
}

function middle(a: Corner, b: Corner): Corner {
  const normal = new THREE.Vector3(a[3] + b[3], a[4] + b[4], a[5] + b[5]).normalize();
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, normal.x, normal.y, normal.z];
}

function length2(a: Corner, b: Corner): number {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

/**
 * Halves each triangle's longest edge until no edge is longer than cell. Whether an edge is halved depends on its
 * length alone, so the triangles on both sides of it split it at the same points and denting opens no cracks.
 */
export function tessellate(geometry: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const positions: number[] = [];
  const normals: number[] = [];
  const limit = cell * cell;
  const corner = (i: number): Corner => [position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i)];
  const split = (a: Corner, b: Corner, c: Corner) => {
    const ab = length2(a, b);
    const bc = length2(b, c);
    const ca = length2(c, a);
    if (Math.max(ab, bc, ca) <= limit) {
      for (const point of [a, b, c]) {
        positions.push(point[0], point[1], point[2]);
        normals.push(point[3], point[4], point[5]);
      }
      return;
    }
    const [p, q, r] = ab >= bc && ab >= ca ? [a, b, c] : bc >= ca ? [b, c, a] : [c, a, b];
    const m = middle(p, q);
    split(p, m, r);
    split(m, q, r);
  };
  for (let i = 0; i < position.count; i += 3) split(corner(i), corner(i + 1), corner(i + 2));
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  result.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return result;
}
