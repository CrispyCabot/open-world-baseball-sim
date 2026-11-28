import type * as THREE from 'three';

const CELL = 8;

/** Buckets static boxes by ground cell so a query only looks at what is nearby. */
export class ColliderGrid {
  private readonly cells = new Map<string, THREE.Box3[]>();
  private readonly seen = new Set<THREE.Box3>();

  constructor(boxes: readonly THREE.Box3[]) {
    this.add(boxes);
  }

  add(boxes: readonly THREE.Box3[]) {
    for (const box of boxes) {
      for (let cx = Math.floor(box.min.x / CELL); cx <= Math.floor(box.max.x / CELL); cx++) {
        for (let cz = Math.floor(box.min.z / CELL); cz <= Math.floor(box.max.z / CELL); cz++) {
          const key = `${cx},${cz}`;
          const cell = this.cells.get(key);
          if (cell) cell.push(box);
          else this.cells.set(key, [box]);
        }
      }
    }
  }

  remove(boxes: readonly THREE.Box3[]) {
    const gone = new Set(boxes);
    for (const box of boxes) {
      for (let cx = Math.floor(box.min.x / CELL); cx <= Math.floor(box.max.x / CELL); cx++) {
        for (let cz = Math.floor(box.min.z / CELL); cz <= Math.floor(box.max.z / CELL); cz++) {
          const key = `${cx},${cz}`;
          const cell = this.cells.get(key);
          if (cell) this.cells.set(key, cell.filter((kept) => !gone.has(kept)));
        }
      }
    }
  }

  query(minX: number, minZ: number, maxX: number, maxZ: number, into: THREE.Box3[] = []): THREE.Box3[] {
    this.seen.clear();
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++) {
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        for (const box of this.cells.get(`${cx},${cz}`) ?? []) {
          if (this.seen.has(box)) continue;
          this.seen.add(box);
          if (box.max.x >= minX && box.min.x <= maxX && box.max.z >= minZ && box.min.z <= maxZ) into.push(box);
        }
      }
    }
    return into;
  }

  near(x: number, z: number, reach: number, into: THREE.Box3[] = []): THREE.Box3[] {
    return this.query(x - reach, z - reach, x + reach, z + reach, into);
  }
}
