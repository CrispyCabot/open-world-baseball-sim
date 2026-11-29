import * as THREE from 'three';
import type { Vehicle } from '../vehicles/Vehicle.js';

const DEPTH = 0.45;
const TEETH = 28;
const baseGeometry = new THREE.BoxGeometry(1, 0.05, DEPTH);
const toothGeometry = new THREE.ConeGeometry(0.05, 0.13, 4);
const baseMaterial = new THREE.MeshStandardMaterial({ color: '#2b2b2e', roughness: 0.8 });
const toothMaterial = new THREE.MeshStandardMaterial({ color: '#c4c7cc', roughness: 0.35, metalness: 0.8 });

/** A strip of spikes lying across the road; each car that runs over it is hit once. */
export class SpikeStrip {
  readonly group = new THREE.Group();
  private readonly hit = new WeakSet<Vehicle>();
  private readonly teeth: THREE.InstancedMesh;

  constructor(
    readonly x: number,
    readonly z: number,
    /** The heading of the road it lies across. */
    readonly heading: number,
    readonly width: number,
  ) {
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    base.scale.x = width;
    base.position.y = 0.025;
    this.teeth = new THREE.InstancedMesh(toothGeometry, toothMaterial, TEETH);
    const place = new THREE.Matrix4();
    for (let n = 0; n < TEETH; n++) {
      place.makeTranslation(((n + 0.5) / TEETH - 0.5) * width, 0.1, (n % 2 ? 0.1 : -0.1));
      this.teeth.setMatrixAt(n, place);
    }
    this.group.add(base, this.teeth);
    this.group.position.set(x, 0, z);
    this.group.rotation.y = heading;
  }

  /** True the first time a vehicle's wheels are over the strip. */
  runOver(vehicle: Vehicle): boolean {
    if (this.hit.has(vehicle)) return false;
    const dx = vehicle.x - this.x;
    const dz = vehicle.z - this.z;
    const along = dx * Math.sin(this.heading) + dz * Math.cos(this.heading);
    const across = dx * Math.cos(this.heading) - dz * Math.sin(this.heading);
    if (Math.abs(along) > DEPTH / 2 + vehicle.spec.length / 2 || Math.abs(across) > this.width / 2 + 0.3) return false;
    this.hit.add(vehicle);
    return true;
  }

  dispose() {
    this.teeth.dispose();
    this.group.removeFromParent();
  }
}
