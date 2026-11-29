import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuildingFrame } from '../buildings/BuildingFrame.js';
import { frameGroup } from '../buildings/frame.js';
import { itemGeometry, itemMaterial, jewelMaterial } from './items.js';
import type { ShelfEntry } from './ShelfEntry.js';
import { shelfSpots } from './shelfLayout.js';

/** Every unit on a floor's walls, one model each, merged into one mesh per material and rebuilt whenever the stock changes. */
export class ItemShelves {
  readonly group: THREE.Group;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly size = new THREE.Vector3();
  private readonly place = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();

  constructor(frame: BuildingFrame) {
    this.group = frameGroup(frame);
  }

  set(entries: readonly ShelfEntry[]) {
    this.clear();
    const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const entry of entries) {
      const material = entry.kind === 'jewelry' ? jewelMaterial : itemMaterial;
      const list = parts.get(material) ?? [];
      parts.set(material, list);
      this.turn.setFromAxisAngle(this.up, entry.slot.heading);
      for (const spot of shelfSpots(entry.kind).slice(0, entry.units)) {
        this.offset.set(spot.x, spot.y, 0).applyQuaternion(this.turn);
        this.place.set(entry.slot.s, entry.y + entry.slot.y, entry.slot.v).add(this.offset);
        this.matrix.compose(this.place, this.turn, this.size.setScalar(spot.scale));
        list.push(itemGeometry(entry.kind, entry.index).clone().applyMatrix4(this.matrix));
      }
    }
    for (const [material, list] of parts) {
      if (!list.length) continue;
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
