import * as THREE from 'three';
import type { Vehicle } from './Vehicle.js';

const MARKS = 900;
const STEP = 0.35;
const SLIDE = 1.2;

/** Dark tyre streaks left on the road wherever the rear wheels slide. */
export class SkidMarks {
  readonly mesh: THREE.InstancedMesh;
  private next = 0;
  private wheels: THREE.Vector3[] | null = null;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly scale = new THREE.Vector3();
  private readonly middle = new THREE.Vector3();

  constructor() {
    const material = new THREE.MeshBasicMaterial({
      color: '#141414',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.24, 1).rotateX(-Math.PI / 2), material, MARKS);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  update(vehicle: Vehicle | null) {
    const sliding = vehicle && !vehicle.airborne && Math.abs(vehicle.slip) > SLIDE;
    if (!vehicle || !sliding) {
      this.wheels = null;
      return;
    }
    const now = this.rearWheels(vehicle);
    const last = this.wheels;
    if (!last) {
      this.wheels = now;
      return;
    }
    const moved = last[0] && now[0] ? last[0].distanceTo(now[0]) : 0;
    if (moved < STEP) return;
    now.forEach((wheel, index) => {
      const from = last[index];
      if (from) this.mark(from, wheel);
    });
    this.wheels = now;
  }

  private rearWheels(vehicle: Vehicle): THREE.Vector3[] {
    const { spec, heading } = vehicle;
    const rear = spec.rearAxles.reduce((sum, axle) => sum + axle, 0) / spec.rearAxles.length;
    const track = spec.width / 2 - 0.25;
    const y = vehicle.y + 0.01;
    return [-1, 1].map(
      (side) =>
        new THREE.Vector3(
          vehicle.x + Math.sin(heading) * rear + Math.cos(heading) * track * side,
          y,
          vehicle.z + Math.cos(heading) * rear - Math.sin(heading) * track * side,
        ),
    );
  }

  private mark(from: THREE.Vector3, to: THREE.Vector3) {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    if (length > 3) return;
    this.middle.addVectors(from, to).multiplyScalar(0.5);
    this.turn.setFromAxisAngle(this.up, Math.atan2(to.x - from.x, to.z - from.z));
    this.scale.set(1, 1, length + 0.04);
    this.mesh.setMatrixAt(this.next, this.matrix.compose(this.middle, this.turn, this.scale));
    this.next = (this.next + 1) % MARKS;
    this.mesh.count = Math.min(MARKS, this.mesh.count + 1);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
