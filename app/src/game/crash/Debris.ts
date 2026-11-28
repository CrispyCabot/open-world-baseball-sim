import * as THREE from 'three';

const STRIDE = 13;
const GRAVITY = 18;

/** Small chunks of body and glass flung out by crashes and explosions, bouncing until they settle and shrink away. */
export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private readonly data: Float32Array;
  private count = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly rotation = new THREE.Euler();
  private readonly quaternion = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();
  private readonly colors: THREE.Color[] = [];

  constructor(private readonly capacity: number) {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.2 });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.35, 0.7), material, capacity);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.data = new Float32Array(capacity * STRIDE);
    for (let n = 0; n < capacity; n++) {
      this.colors.push(new THREE.Color());
      this.mesh.setColorAt(n, this.colors[n] ?? new THREE.Color());
    }
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, color: THREE.Color, life = 6) {
    if (this.count >= this.capacity) return;
    const index = this.count++;
    const o = index * STRIDE;
    const d = this.data;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = vx;
    d[o + 4] = vy;
    d[o + 5] = vz;
    d[o + 6] = Math.random() * Math.PI;
    d[o + 7] = Math.random() * Math.PI;
    d[o + 8] = (Math.random() - 0.5) * 18;
    d[o + 9] = (Math.random() - 0.5) * 18;
    d[o + 10] = size;
    d[o + 11] = 0;
    d[o + 12] = life;
    this.colors[index]?.copy(color);
    this.mesh.setColorAt(index, color);
  }

  update(dt: number) {
    const d = this.data;
    let n = 0;
    while (n < this.count) {
      const o = n * STRIDE;
      const age = (d[o + 11] ?? 0) + dt;
      const life = d[o + 12] ?? 1;
      if (age >= life) {
        this.count--;
        d.copyWithin(o, this.count * STRIDE, this.count * STRIDE + STRIDE);
        const last = this.colors[this.count];
        if (last) {
          this.colors[n]?.copy(last);
          this.mesh.setColorAt(n, last);
        }
        continue;
      }
      d[o + 11] = age;
      const size = d[o + 10] ?? 0.2;
      let vy = (d[o + 4] ?? 0) - GRAVITY * dt;
      let y = (d[o + 1] ?? 0) + vy * dt;
      const floor = size * 0.18;
      let spinning = 1;
      if (y < floor) {
        y = floor;
        vy = Math.abs(vy) > 1.5 ? -vy * 0.35 : 0;
        d[o + 3] = (d[o + 3] ?? 0) * 0.55;
        d[o + 5] = (d[o + 5] ?? 0) * 0.55;
        spinning = vy === 0 ? 0 : 0.5;
      }
      d[o + 4] = vy;
      d[o + 1] = y;
      d[o] = (d[o] ?? 0) + (d[o + 3] ?? 0) * dt;
      d[o + 2] = (d[o + 2] ?? 0) + (d[o + 5] ?? 0) * dt;
      d[o + 8] = (d[o + 8] ?? 0) * spinning;
      d[o + 9] = (d[o + 9] ?? 0) * spinning;
      d[o + 6] = (d[o + 6] ?? 0) + (d[o + 8] ?? 0) * dt;
      d[o + 7] = (d[o + 7] ?? 0) + (d[o + 9] ?? 0) * dt;
      const shrink = Math.min(1, (life - age) / 1.5) * size;
      this.position.set(d[o] ?? 0, y, d[o + 2] ?? 0);
      this.rotation.set(d[o + 6] ?? 0, d[o + 7] ?? 0, 0);
      this.scale.setScalar(Math.max(0.001, shrink));
      this.mesh.setMatrixAt(n, this.matrix.compose(this.position, this.quaternion.setFromEuler(this.rotation), this.scale));
      n++;
    }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
