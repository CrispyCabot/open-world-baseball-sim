import type * as THREE from 'three';
import type { GarageBay } from './GarageBay.js';
import type { GarageOutline } from './GarageOutline.js';
import type { GarageSite } from './GarageSite.js';
import type { GarageStep } from './GarageStep.js';
import { Garage } from './Garage.js';

/** Height gaps below this count as one level, where nobody needs a way up. */
const SAME_LEVEL = 1.6;

/** Every parking garage in the city, with the questions the rest of the game asks of them. */
export class Garages {
  readonly list: Garage[];
  readonly colliders: THREE.Box3[];
  /** Each garage's bays, one list per garage. */
  readonly bays: GarageBay[][];
  readonly outlines: GarageOutline[];

  constructor(sites: readonly GarageSite[]) {
    this.list = sites.map((site) => new Garage(site));
    this.colliders = this.list.flatMap((garage) => garage.colliders);
    this.bays = this.list.map((garage) => garage.bays);
    this.outlines = this.list.map((garage) => garage.outline);
  }

  at(x: number, z: number, margin = 0): Garage | null {
    return this.list.find((garage) => garage.contains(x, z, margin)) ?? null;
  }

  /** The highest ramp under a point no higher than limit, or -Infinity off every ramp. */
  surface(x: number, z: number, limit: number): number {
    for (const garage of this.list) if (garage.contains(x, z, 0.5)) return garage.surface(x, z, limit);
    return -Infinity;
  }

  /**
   * Where someone should head next to reach tx, ty, tz: out of a garage the target is not in, then in and up or down
   * the one it is in. Null when nothing stands between them, as on one deck of one garage with no ramp wall between.
   */
  step(x: number, y: number, z: number, tx: number, ty: number, tz: number): GarageStep | null {
    const here = this.at(x, z);
    const there = this.at(tx, tz);
    if (here && here !== there) return here.step(x, y, z, 0);
    if (!there) return null;
    const goal = there.progress(tx, ty, tz);
    if (here === there && Math.abs(y - ty) < SAME_LEVEL) {
      if (!there.onRamp(x, z) && !there.onRamp(tx, tz)) return null;
      if (Math.abs(there.progress(x, y, z) - goal) < 0.5) return null;
    }
    return there.step(x, y, z, goal);
  }
}
