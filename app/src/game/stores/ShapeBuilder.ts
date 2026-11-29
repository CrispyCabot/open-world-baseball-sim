import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const color = new THREE.Color();
const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const euler = new THREE.Euler();
const place = new THREE.Vector3();
const size = new THREE.Vector3();

/** Merges small painted primitives into one vertex-coloured geometry, for item models drawn by instancing. */
export class ShapeBuilder {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, paint: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale: [number, number, number] = [1, 1, 1]): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    geometry.dispose();
    flat.deleteAttribute('uv');
    rotation.setFromEuler(euler.set(rx, ry, rz));
    flat.applyMatrix4(matrix.compose(place.set(x, y, z), rotation, size.set(...scale)));
    color.set(paint);
    const count = flat.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let n = 0; n < count; n++) colors.set([color.r, color.g, color.b], n * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(flat);
    return this;
  }

  box(paint: string, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), paint, x, y, z, rx, ry, rz);
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts) ?? new THREE.BufferGeometry();
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    return merged;
  }
}
