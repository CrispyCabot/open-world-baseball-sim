import * as THREE from 'three';
import { bake } from '../bake.js';
import type { BuildingFrame } from './BuildingFrame.js';
import { frameGroup, localBox } from './frame.js';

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

  /** Merges every plain mesh into one per material; interiors keep shadows off after the merge. */
  bake() {
    bake(this.group);
    this.group.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = this.shadows;
      child.receiveShadow = this.shadows;
    });
  }
}
