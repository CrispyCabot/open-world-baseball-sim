import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const wood = new THREE.MeshStandardMaterial({ color: '#c99a5b', roughness: 0.55 });
const tape = new THREE.MeshStandardMaterial({ color: '#1f2226', roughness: 0.8 });

/** A bat lying along +Z from the knob at the origin to the barrel tip at 0.86 m. */
export function createBat(): THREE.Group {
  const bat = new THREE.Group();
  const barrel = mergeGeometries([
    new THREE.CylinderGeometry(0.014, 0.012, 0.32, 10).translate(0, 0.2, 0),
    new THREE.CylinderGeometry(0.033, 0.014, 0.3, 12).translate(0, 0.51, 0),
    new THREE.CylinderGeometry(0.034, 0.033, 0.2, 12).translate(0, 0.76, 0),
  ]).rotateX(Math.PI / 2);
  const grip = new THREE.CylinderGeometry(0.017, 0.016, 0.06, 10).translate(0, 0.03, 0).rotateX(Math.PI / 2);
  for (const mesh of [new THREE.Mesh(barrel, wood), new THREE.Mesh(grip, tape)]) {
    mesh.castShadow = true;
    bat.add(mesh);
  }
  return bat;
}
