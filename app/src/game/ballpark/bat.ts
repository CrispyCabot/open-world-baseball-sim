import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BatShape } from './BatShape.js';

const wood = new THREE.MeshStandardMaterial({ color: '#c99a5b', roughness: 0.55 });
const tape = new THREE.MeshStandardMaterial({ color: '#1f2226', roughness: 0.8 });

/** A bat lying along +Z from the knob at the origin to the barrel tip, 0.86 m at regular size. */
export function createBat(shape = new BatShape()): THREE.Group {
  const { length, scale } = shape;
  const bat = new THREE.Group();
  const barrel = mergeGeometries([
    new THREE.CylinderGeometry(0.014, 0.012, 0.32 * length, 10).translate(0, 0.2 * length, 0),
    new THREE.CylinderGeometry(0.033 * scale, 0.014, 0.3 * length, 12).translate(0, 0.51 * length, 0),
    new THREE.CylinderGeometry(0.034 * scale, 0.033 * scale, 0.2 * length, 12).translate(0, 0.76 * length, 0),
  ]).rotateX(Math.PI / 2);
  const grip = new THREE.CylinderGeometry(0.017, 0.016, 0.06, 10).translate(0, 0.03, 0).rotateX(Math.PI / 2);
  for (const mesh of [new THREE.Mesh(barrel, wood), new THREE.Mesh(grip, tape)]) {
    mesh.castShadow = true;
    bat.add(mesh);
  }
  return bat;
}

/** Swaps a bat group's model for one of the given shape, keeping the group where it is. */
export function reshapeBat(bat: THREE.Group, shape: BatShape) {
  for (const child of [...bat.children]) {
    if (child instanceof THREE.Mesh) child.geometry.dispose();
    bat.remove(child);
  }
  bat.add(...createBat(shape).children);
}
