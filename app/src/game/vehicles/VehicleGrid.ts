import type { Vehicle } from './Vehicle.js';

const OFFSET = 1024;
const SPAN = 2048;

/** Vehicles bucketed by the cell their center was in when added, so a query only looks at what is close by. */
export class VehicleGrid {
  private readonly cells = new Map<number, Vehicle[]>();
  private readonly spare: Vehicle[][] = [];
  private reach = 0;

  constructor(private readonly size: number) {}

  clear() {
    for (const list of this.cells.values()) {
      list.length = 0;
      this.spare.push(list);
    }
    this.cells.clear();
    this.reach = 0;
  }

  add(vehicle: Vehicle) {
    const key = this.key(Math.floor(vehicle.x / this.size), Math.floor(vehicle.z / this.size));
    let list = this.cells.get(key);
    if (!list) {
      list = this.spare.pop() ?? [];
      this.cells.set(key, list);
    }
    list.push(vehicle);
    this.reach = Math.max(this.reach, vehicle.reach);
  }

  /** Fills out with every vehicle that may reach within radius of (x, z), measured on each axis from where it is now. */
  near(x: number, z: number, radius: number, out: Vehicle[]): Vehicle[] {
    out.length = 0;
    const span = radius + this.reach;
    const i1 = Math.floor((x + span) / this.size);
    const j0 = Math.floor((z - span) / this.size);
    const j1 = Math.floor((z + span) / this.size);
    for (let i = Math.floor((x - span) / this.size); i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const list = this.cells.get(this.key(i, j));
        if (!list) continue;
        for (const vehicle of list) {
          const limit = radius + vehicle.reach;
          if (Math.abs(vehicle.x - x) <= limit && Math.abs(vehicle.z - z) <= limit) out.push(vehicle);
        }
      }
    }
    return out;
  }

  private key(i: number, j: number): number {
    return (i + OFFSET) * SPAN + (j + OFFSET);
  }
}
