import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuildingFrame } from '../buildings/BuildingFrame.js';
import { frameGroup } from '../buildings/frame.js';
import { itemGeometry, itemMaterial, jewelMaterial } from './items.js';
import type { ShelfEntry } from './ShelfEntry.js';

/** Every item on a floor's walls merged into one mesh per material, rebuilt whenever the stock changes. */
export class ItemShelves {
  readonly group: THREE.Group;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly place = new THREE.Vector3();

  constructor(frame: BuildingFrame) {
    this.group = frameGroup(frame);
  }

  set(entries: readonly ShelfEntry[]) {
    this.clear();
    const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const entry of entries) {
      const material = entry.kind === 'jewelry' ? jewelMaterial : itemMaterial;
      this.place.set(entry.slot.s, entry.y + entry.slot.y, entry.slot.v);
      this.matrix.compose(this.place, this.turn.setFromAxisAngle(this.up, entry.slot.heading), this.one);
      parts.set(material, [...(parts.get(material) ?? []), itemGeometry(entry.kind, entry.index).clone().applyMatrix4(this.matrix)]);
    }
    for (const [material, list] of parts) {
      const merged = mergeGeometries(list);
      for (const part of list) part.dispose();
      if (merged) this.group.add(new THREE.Mesh(merged, material));
    }
  }

  clear() {
    for (const child of [...this.group.children]) {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
      child.removeFromParent();
    }
  }
}
