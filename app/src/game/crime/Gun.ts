import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { Vehicle } from '../vehicles/Vehicle.js';
import type { Officer } from './Officer.js';
import { POLICE } from './tuning.js';

const OFFICER_RADIUS = 0.75;
const TRACER_TIME = 0.08;

/** Where a ray from (x, z) along (dx, dz) first enters a car's footprint, in metres along it, or Infinity. */
function rayIntoCar(x: number, z: number, dx: number, dz: number, car: Vehicle): number {
  const rect = car.cabRect;
  const fx = Math.sin(rect.heading);
  const fz = Math.cos(rect.heading);
  const ox = x - rect.x;
  const oz = z - rect.z;
  let near = 0;
  let far: number = POLICE.gunRange;
  for (const [ax, az, half] of [
    [fx, fz, rect.hz],
    [-fz, fx, rect.hx],
  ] as const) {
    const start = ox * ax + oz * az;
    const step = dx * ax + dz * az;
    if (Math.abs(step) < 1e-9) {
      if (Math.abs(start) > half) return Infinity;
      continue;
    }
    const t0 = (-half - start) / step;
    const t1 = (half - start) / step;
    near = Math.max(near, Math.min(t0, t1));
    far = Math.min(far, Math.max(t0, t1));
  }
  return near <= far ? near : Infinity;
}

/** The pistol from the Sketchy Shop: a short tracer and flash, and a hit test against officers and their cars. */
export class Gun {
  readonly group = new THREE.Group();
  /** The pistol shape, for the player's hand. */
  readonly model = new THREE.Group();
  private readonly tracer: THREE.Line;
  private readonly flash: THREE.Mesh;
  private readonly positions: Float32Array;
  private fade = 0;
  private wait = 0;

  constructor() {
    const metal = new THREE.MeshStandardMaterial({ color: '#25272b', roughness: 0.5, metalness: 0.4 });
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.22), metal);
    barrel.position.set(0, -0.02, 0.1);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.06), metal);
    grip.position.set(0, -0.08, 0.02);
    grip.rotation.x = 0.25;
    this.model.add(barrel, grip);
    this.model.visible = false;
    this.positions = new Float32Array(6);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.tracer = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: '#ffe8a0', transparent: true }));
    this.tracer.frustumCulled = false;
    this.tracer.visible = false;
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true }));
    this.flash.visible = false;
    this.group.add(this.tracer, this.flash);
  }

  get ready(): boolean {
    return this.wait <= 0;
  }

  update(dt: number) {
    this.wait = Math.max(0, this.wait - dt);
    this.fade = Math.max(0, this.fade - dt);
    const shown = this.fade > 0;
    this.tracer.visible = shown;
    this.flash.visible = shown;
    if (shown) {
      const alpha = this.fade / TRACER_TIME;
      (this.tracer.material as THREE.LineBasicMaterial).opacity = alpha;
      (this.flash.material as THREE.MeshBasicMaterial).opacity = alpha;
    }
  }

  /** Fires from a point along a ground direction; returns the officer hit and whether it was their car, or null for a miss. */
  fire(from: THREE.Vector3, dx: number, dz: number, officers: readonly Officer[], clear: (ax: number, az: number, bx: number, bz: number) => boolean): { officer: Officer; car: boolean } | null {
    this.wait = POLICE.gunCooldown;
    let best: number = POLICE.gunRange;
    let hit: { officer: Officer; car: boolean } | null = null;
    for (const officer of officers) {
      if (officer.leaving) continue;
      if (!officer.inCar && !officer.knockedDown) {
        const ox = officer.body.position.x - from.x;
        const oz = officer.body.position.z - from.z;
        const along = ox * dx + oz * dz;
        if (along > 0 && along < best && Math.abs(ox * -dz + oz * dx) < OFFICER_RADIUS) {
          best = along;
          hit = { officer, car: false };
        }
      }
      if (!officer.carDisabled) {
        const along = rayIntoCar(from.x, from.z, dx, dz, officer.car);
        if (along < best) {
          best = along;
          hit = { officer, car: true };
        }
      }
    }
    const end = Math.min(best, POLICE.gunRange);
    const ex = from.x + dx * end;
    const ez = from.z + dz * end;
    if (hit && !clear(from.x, from.z, ex, ez)) hit = null;
    audio.play('police.gunshot', { at: from });
    if (hit?.car) audio.play('police.bulletHit', { at: { x: ex, z: ez } });
    this.positions.set([from.x + dx * 0.4, from.y, from.z + dz * 0.4, ex, from.y - 0.2, ez]);
    this.tracer.geometry.getAttribute('position').needsUpdate = true;
    this.tracer.geometry.computeBoundingSphere();
    this.flash.position.set(from.x + dx * 0.45, from.y, from.z + dz * 0.45);
    this.fade = TRACER_TIME;
    return hit;
  }
}
