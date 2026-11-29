import * as THREE from 'three';
import type { ColliderGrid } from '../ColliderGrid.js';
import type { Rect } from '../vehicles/Rect.js';
import type { Vehicle } from '../vehicles/Vehicle.js';
import type { VehicleGrid } from '../vehicles/VehicleGrid.js';
import type { Contact } from './Contact.js';
import type { Impact } from './Impact.js';
import { rectContact } from './rectContact.js';

const VEHICLE_BOUNCE = 0.12;
const WALL_BOUNCE = 0.1;
const VEHICLE_FRICTION = 0.45;
const WALL_FRICTION = 0.35;
const SLOP = 0.005;
const MAX_IMPACTS = 96;
/** Impacts softer than this are only pushes, not worth reporting. */
const REPORT_DV = 0.35;
const SCRAPE_SPEED = 4;

/** Pushes vehicles apart and trades momentum between them, or off the city's walls, from their masses. */
export class Collisions {
  readonly impacts: Impact[] = [];
  count = 0;
  private stamp = 0;
  private readonly contact: Contact = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0 };
  private readonly wall: Rect = { x: 0, z: 0, hx: 0, hz: 0, heading: 0 };
  private readonly boxes: THREE.Box3[] = [];
  private readonly nearby: Vehicle[] = [];
  private readonly va = new THREE.Vector2();
  private readonly vb = new THREE.Vector2();

  constructor(
    private readonly grid: ColliderGrid,
    private readonly wake: (vehicle: Vehicle) => void,
  ) {
    for (let n = 0; n < MAX_IMPACTS; n++) {
      this.impacts.push({ vehicle: null as unknown as Vehicle, other: null, x: 0, z: 0, y: 0, dx: 0, dz: 0, dv: 0, scrape: 0 });
    }
  }

  /** Forgets last frame's impacts; resolve() adds to them across every substep. */
  begin() {
    this.count = 0;
  }

  /** vehicles holds everyone, placed where they were at the start of the frame; pad covers how far any has moved since. */
  resolve(movers: readonly Vehicle[], vehicles: VehicleGrid, pad: number) {
    this.stamp++;
    for (let index = 0; index < movers.length; index++) {
      const vehicle = movers[index];
      if (!vehicle) continue;
      vehicle.stamp = this.stamp;
      vehicle.order = index;
    }
    for (let index = 0; index < movers.length; index++) {
      const a = movers[index];
      if (!a) continue;
      if (!a.cruising) this.walls(a);
      for (const b of vehicles.near(a.x, a.z, a.reach + pad, this.nearby)) {
        if (b === a || (b.stamp === this.stamp && b.order < index)) continue;
        if (b.y >= a.y + a.height || a.y >= b.y + b.height) continue;
        const reach = a.reach + b.reach;
        if (Math.abs(b.x - a.x) > reach || Math.abs(b.z - a.z) > reach) continue;
        for (const ra of a.rects) {
          for (const rb of b.rects) {
            if (rectContact(ra, rb, this.contact)) this.pair(a, b);
          }
        }
      }
    }
  }

  /** A landing that came down harder than the suspension takes, reported as a blow under the front of the car. */
  land(vehicle: Vehicle, dv: number) {
    const fx = Math.sin(vehicle.heading);
    const fz = Math.cos(vehicle.heading);
    const reach = vehicle.spec.length / 2 - 0.3;
    this.report(vehicle, null, vehicle.x + fx * reach, vehicle.z + fz * reach, 0.35, -fx, -fz, dv, 0);
  }

  private walls(vehicle: Vehicle) {
    for (const rect of vehicle.rects) {
      this.boxes.length = 0;
      for (const box of this.grid.near(rect.x, rect.z, Math.hypot(rect.hx, rect.hz), this.boxes)) {
        if (box.max.y <= vehicle.y + 0.35 || box.min.y >= vehicle.y + vehicle.height) continue;
        const wall = this.wall;
        wall.x = (box.min.x + box.max.x) / 2;
        wall.z = (box.min.z + box.max.z) / 2;
        wall.hx = (box.max.x - box.min.x) / 2;
        wall.hz = (box.max.z - box.min.z) / 2;
        if (rectContact(rect, wall, this.contact)) this.pair(vehicle, null);
      }
    }
  }

  /** a against b, or against a wall when b is null, using the contact just found. */
  private pair(a: Vehicle, b: Vehicle | null) {
    const { nx, nz, depth, px, pz } = this.contact;
    if (b?.baked) this.wake(b);
    if (b) {
      a.bumped = true;
      b.bumped = true;
    }
    const wa = 1 / a.mass;
    const wb = b ? 1 / b.mass : 0;
    const push = Math.max(0, depth - SLOP) / (wa + wb);
    a.shift(-nx * push * wa, -nz * push * wa);
    b?.shift(nx * push * wb, nz * push * wb);

    const rax = px - a.x;
    const raz = pz - a.z;
    const rbx = b ? px - b.x : 0;
    const rbz = b ? pz - b.z : 0;
    a.velocityAt(rax, raz, this.va);
    if (b) b.velocityAt(rbx, rbz, this.vb);
    else this.vb.set(0, 0);
    const rx = this.vb.x - this.va.x;
    const rz = this.vb.y - this.va.y;
    const closing = rx * nx + rz * nz;
    if (closing >= 0) return;

    const tx = -nz;
    const tz = nx;
    const an = nx * raz - nz * rax;
    const bn = nx * rbz - nz * rbx;
    const at = tx * raz - tz * rax;
    const bt = tx * rbz - tz * rbx;
    const ia = 1 / a.inertia;
    const ib = b ? 1 / b.inertia : 0;
    const bounce = b ? VEHICLE_BOUNCE : WALL_BOUNCE;
    const friction = b ? VEHICLE_FRICTION : WALL_FRICTION;
    const j = (-(1 + bounce) * closing) / (wa + wb + an * an * ia + bn * bn * ib);
    const sliding = rx * tx + rz * tz;
    const limit = friction * j;
    const jt = THREE.MathUtils.clamp(-sliding / (wa + wb + at * at * ia + bt * bt * ib), -limit, limit);
    const ix = nx * j + tx * jt;
    const iz = nz * j + tz * jt;
    a.applyImpulse(-ix, -iz, rax, raz);
    b?.applyImpulse(ix, iz, rbx, rbz);

    const y = Math.min(a.height, b ? b.height : a.height) * 0.45;
    const scrape = Math.abs(sliding);
    this.report(a, b, px, pz, y, -nx, -nz, j * wa, scrape);
    if (b) this.report(b, a, px, pz, y, nx, nz, j * wb, scrape);
  }

  private report(vehicle: Vehicle, other: Vehicle | null, x: number, z: number, y: number, dx: number, dz: number, dv: number, scrape: number) {
    vehicle.jolt = Math.max(vehicle.jolt, dv);
    if ((dv < REPORT_DV && scrape < SCRAPE_SPEED) || this.count >= MAX_IMPACTS) return;
    const impact = this.impacts[this.count++];
    if (!impact) return;
    impact.vehicle = vehicle;
    impact.other = other;
    impact.x = x;
    impact.z = z;
    impact.y = THREE.MathUtils.clamp(y, 0.35, 1.3);
    impact.dx = dx;
    impact.dz = dz;
    impact.dv = dv;
    impact.scrape = scrape;
  }
}
