import * as THREE from 'three';
import { bake } from '../bake.js';
import type { BuildingFrame } from './BuildingFrame.js';
import { frameGroup, localBox } from './frame.js';
import { paintedFinish } from './interiorMaterials.js';

/** Collects meshes in a building's frame (s across, world y up, v in from the door) and their world colliders. */
export class InteriorBuilder {
  readonly group: THREE.Group;
  readonly colliders: THREE.Box3[] = [];

  constructor(
    readonly frame: BuildingFrame,
    private readonly shadows = false,
  ) {
    this.group = frameGroup(frame);
  }

  add<T extends THREE.Object3D>(object: T): T {
    object.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = this.shadows;
      child.receiveShadow = this.shadows;
    });
    this.group.add(object);
    return object;
  }

  /** Places any mesh at a local point, turned about y by a local heading. */
  place<T extends THREE.Object3D>(object: T, s: number, y: number, v: number, heading = 0): T {
    object.position.set(s, y, v);
    object.rotation.y = heading;
    return this.add(object);
  }

  block(material: THREE.Material | THREE.Material[], s0: number, s1: number, y0: number, y1: number, v0: number, v1: number, collide = true): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(s1 - s0, y1 - y0, v1 - v0), material);
    this.place(mesh, (s0 + s1) / 2, (y0 + y1) / 2, (v0 + v1) / 2);
    if (collide) this.solid(s0, s1, y0, y1, v0, v1);
    return mesh;
  }

  solid(s0: number, s1: number, y0: number, y1: number, v0: number, v1: number): THREE.Box3 {
    const box = localBox(this.frame, s0, s1, y0, y1, v0, v1);
    this.colliders.push(box);
    return box;
  }

  /** A flat panel facing up (floors) or down (ceilings). */
  floor(material: THREE.Material, s0: number, s1: number, v0: number, v1: number, y: number, down = false): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(s1 - s0, v1 - v0).rotateX(down ? Math.PI / 2 : -Math.PI / 2);
    return this.place(new THREE.Mesh(geometry, material), (s0 + s1) / 2, y, (v0 + v1) / 2);
  }

  /** Merges every plain mesh into one per material, painted ones into one per broad finish; interiors keep shadows off after the merge. */
  bake() {
    const color = new THREE.Color();
    this.group.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) return;
      const paint = (child.material as THREE.Material).userData.paint as { color: string; roughness: number; metalness: number; glow: number } | undefined;
      if (!paint) return;
      const geometry = child.geometry as THREE.BufferGeometry;
      const count = geometry.getAttribute('position').count;
      color.set(paint.color);
      const colors = new Float32Array(count * 3);
      for (let n = 0; n < count; n++) colors.set([color.r, color.g, color.b], n * 3);
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      child.material = paint.roughness < 0 ? paintedFinish(-1, 0, 0) : paintedFinish(paint.roughness < 0.45 ? 0.3 : paint.roughness < 0.7 ? 0.55 : 0.82, paint.metalness > 0.3 ? 0.6 : 0, paint.glow >= 0.25 ? 0.3 : 0.18);
    });
    bake(this.group);
    this.group.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = this.shadows;
      child.receiveShadow = this.shadows;
    });
  }
}
