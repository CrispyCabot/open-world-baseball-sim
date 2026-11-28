import * as THREE from 'three';
import type { BodyPart } from './BodyPart.js';
import type { Drive } from './Drive.js';
import { type Layer, layerMeshes, partsGeometry, staticGeometry, trailerStaticGeometry, wheelGeometry, wheelSpots } from './model.js';
import type { Rect } from './Rect.js';
import type { VehicleSpec } from './VehicleSpec.js';
import type { VehicleWorld } from './VehicleWorld.js';

const SLICE = 1.1;
const REVERSE_SPEED = 8;
const BRAKE = 16;
const COAST = 2.5;
const MAX_JACKKNIFE = 1.35;
const DRIFT_SPEED = 5;
const HANDBRAKE_DRAG = 4;
const DRIFT_YAW = 3;

interface Slice {
  z0: number;
  z1: number;
  top: number;
}

function profile(parts: BodyPart[], length: number): Slice[] {
  const solid = parts.filter((part) => part.finish !== 'headlight' && part.finish !== 'taillight');
  const count = Math.max(1, Math.round(length / SLICE));
  return Array.from({ length: count }, (_, n) => {
    const z0 = -length / 2 + (n * length) / count;
    const z1 = z0 + length / count;
    const top = Math.max(0.5, ...solid.filter((part) => part.z[0] < z1 && part.z[1] > z0).map((part) => part.y[1]));
    return { z0, z1, top };
  });
}

function approach(current: number, target: number, step: number): number {
  return current < target ? Math.min(target, current + step) : Math.max(target, current - step);
}

export class Vehicle {
  x = 0;
  z = 0;
  y = 0;
  heading = 0;
  trailerHeading = 0;
  speed = 0;
  steer = 0;
  /** Sideways speed, to the left, while the rear end is sliding. */
  slip = 0;
  /** How well the tyres hold the road: 1 is full grip, lower while the handbrake breaks the rear loose. */
  traction = 1;
  readonly colliders: THREE.Box3[] = [];
  readonly height: number;
  object: THREE.Group | null = null;
  private readonly cabSlices: Slice[];
  private readonly trailerSlices: Slice[];
  private cab: THREE.Group | null = null;
  private trailer: THREE.Group | null = null;
  private readonly spinning: THREE.Object3D[] = [];
  private readonly steering: THREE.Object3D[] = [];

  constructor(
    readonly spec: VehicleSpec,
    readonly paint: string,
  ) {
    this.cabSlices = profile(spec.parts, spec.length);
    this.trailerSlices = spec.trailer ? profile(spec.trailer.parts, spec.trailer.length) : [];
    this.height = Math.max(...this.cabSlices.map((slice) => slice.top));
  }

  setPose(x: number, z: number, heading: number, y = 0) {
    this.x = x;
    this.z = z;
    this.y = y;
    this.heading = heading;
    this.trailerHeading = heading;
    this.refresh();
  }

  get cabRect(): Rect {
    return { x: this.x, z: this.z, hx: this.spec.width / 2, hz: this.spec.length / 2, heading: this.heading };
  }

  get trailerRect(): Rect | null {
    const trailer = this.spec.trailer;
    if (!trailer) return null;
    const centre = this.trailerCentre();
    return { x: centre.x, z: centre.y, hx: trailer.width / 2, hz: trailer.length / 2, heading: this.trailerHeading };
  }

  get rects(): Rect[] {
    const trailer = this.trailerRect;
    return trailer ? [this.cabRect, trailer] : [this.cabRect];
  }

  /** Points along the centre line of every part of the rig, for traffic to stop short of. */
  points(): THREE.Vector2[] {
    return this.rects.flatMap((rect) => {
      const fx = Math.sin(rect.heading);
      const fz = Math.cos(rect.heading);
      const count = Math.ceil(rect.hz);
      return Array.from({ length: count * 2 + 1 }, (_, n) => {
        const along = -rect.hz + (n * rect.hz) / count;
        return new THREE.Vector2(rect.x + fx * along, rect.z + fz * along);
      });
    });
  }

  /** World-space copies of the parked model, for merging many vehicles into a few meshes. */
  bakedLayers(): Partial<Record<Layer, THREE.BufferGeometry>>[] {
    const place = (layers: Partial<Record<Layer, THREE.BufferGeometry>>, x: number, z: number, heading: number) => {
      const matrix = new THREE.Matrix4().makeRotationY(heading).setPosition(x, this.y, z);
      for (const geometry of Object.values(layers)) geometry.applyMatrix4(matrix);
      return layers;
    };
    const baked = [place(staticGeometry(this.spec, this.paint), this.x, this.z, this.heading)];
    const trailer = this.trailerRect;
    if (trailer) baked.push(place(trailerStaticGeometry(this.spec, this.paint), trailer.x, trailer.z, this.trailerHeading));
    return baked;
  }

  /** A model with its wheels baked in, or with spinning and steering wheels when articulated. */
  build(articulated: boolean): THREE.Group {
    const object = new THREE.Group();
    const cab = new THREE.Group();
    if (articulated) {
      cab.add(...layerMeshes(partsGeometry(this.spec.parts, this.spec.width, this.paint)));
      const wheel = wheelGeometry(this.spec.wheelRadius);
      for (const [x, y, z] of wheelSpots([this.spec.frontAxle, ...this.spec.rearAxles], this.spec.width, this.spec.wheelRadius)) {
        const [mesh] = layerMeshes({ body: wheel });
        if (!mesh) continue;
        const pivot = new THREE.Group();
        pivot.position.set(x, y, z);
        pivot.add(mesh);
        cab.add(pivot);
        this.spinning.push(mesh);
        if (z === this.spec.frontAxle) this.steering.push(pivot);
      }
    } else {
      cab.add(...layerMeshes(staticGeometry(this.spec, this.paint)));
    }
    object.add(cab);
    this.cab = cab;
    if (this.spec.trailer) {
      const trailer = new THREE.Group();
      trailer.add(...layerMeshes(trailerStaticGeometry(this.spec, this.paint)));
      object.add(trailer);
      this.trailer = trailer;
    }
    this.object = object;
    this.refresh();
    return object;
  }

  dispose() {
    this.object?.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    this.object?.removeFromParent();
    this.object = null;
    this.cab = null;
    this.trailer = null;
    this.spinning.length = 0;
    this.steering.length = 0;
  }

  /** The direction the body is actually travelling, between where it points and where it slides. */
  get travelHeading(): number {
    return this.heading + Math.atan2(this.slip, Math.max(2, Math.abs(this.speed)));
  }

  stop() {
    this.speed = 0;
    this.steer = 0;
    this.slip = 0;
    this.traction = 1;
  }

  drive(dt: number, control: Drive, world: VehicleWorld) {
    const { spec } = this;
    const before = { x: this.x, z: this.z, y: this.y, heading: this.heading, trailerHeading: this.trailerHeading };
    const drifting = control.handbrake && Math.abs(this.speed) > DRIFT_SPEED;

    if (control.handbrake && !drifting) this.speed = approach(this.speed, 0, BRAKE * 1.2 * dt);
    else {
      if (control.throttle > 0.05) {
        this.speed = this.speed < -0.3 ? approach(this.speed, 0, BRAKE * dt) : this.speed + spec.acceleration * control.throttle * dt;
      } else if (control.throttle < -0.05) {
        this.speed = this.speed > 0.3 ? approach(this.speed, 0, BRAKE * dt) : this.speed + spec.acceleration * 0.6 * control.throttle * dt;
      } else this.speed = approach(this.speed, 0, COAST * dt);
      if (drifting) this.speed = approach(this.speed, 0, HANDBRAKE_DRAG * dt);
    }
    this.speed = THREE.MathUtils.clamp(this.speed, -REVERSE_SPEED, spec.maxSpeed);
    this.speed -= this.speed * Math.abs(this.speed) * 0.0009 * dt;

    const looseness = THREE.MathUtils.clamp((14 - spec.length) / 9, 0.3, 1);
    const powerSlide = control.throttle > 0.5 && Math.abs(control.steer) > 0.5;
    if (drifting) this.traction = approach(this.traction, 1 - 0.85 * looseness, 6 * dt);
    else this.traction = approach(this.traction, 1, (powerSlide ? 0.7 : 2) * dt);
    const loose = 1 - this.traction;

    const grip = 1 / (1 + Math.abs(this.speed) / 14);
    this.steer = approach(this.steer, -control.steer * spec.maxSteer * grip, (3 + 3 * loose) * dt);

    const rear = spec.rearAxles.reduce((sum, axle) => sum + axle, 0) / spec.rearAxles.length;
    const wheelbase = spec.frontAxle - rear;
    const bicycle = (this.speed * Math.tan(this.steer)) / wheelbase;
    let yaw = bicycle * (1 + 0.9 * loose);
    if (loose > 0.01) yaw = THREE.MathUtils.clamp(yaw, -Math.max(Math.abs(bicycle), DRIFT_YAW), Math.max(Math.abs(bicycle), DRIFT_YAW));
    const turn = yaw * dt;

    const pivot = THREE.MathUtils.lerp(rear, spec.frontAxle, 0.7 * loose);
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const px = this.x + fx * pivot + (fx * this.speed + fz * this.slip) * dt;
    const pz = this.z + fz * pivot + (fz * this.speed - fx * this.slip) * dt;
    this.heading += turn;
    this.x = px - Math.sin(this.heading) * pivot;
    this.z = pz - Math.cos(this.heading) * pivot;

    const kept = turn * loose;
    const forward = this.speed;
    this.speed = forward * Math.cos(kept) + this.slip * Math.sin(kept);
    this.slip = -forward * Math.sin(kept) + this.slip * Math.cos(kept);
    this.slip *= Math.exp(-THREE.MathUtils.lerp(1.2, 14, this.traction) * dt);
    if (Math.abs(this.slip) < 0.02) this.slip = 0;

    const trailer = spec.trailer;
    if (trailer) {
      const pull = trailer.kingpin - trailer.axles.reduce((sum, axle) => sum + axle, 0) / trailer.axles.length;
      const bend = Math.atan2(Math.sin(this.heading - this.trailerHeading), Math.cos(this.heading - this.trailerHeading));
      this.trailerHeading += ((this.speed * Math.sin(bend)) / pull) * dt;
      const after = Math.atan2(Math.sin(this.heading - this.trailerHeading), Math.cos(this.heading - this.trailerHeading));
      if (Math.abs(after) > MAX_JACKKNIFE) this.trailerHeading = this.heading - Math.sign(after) * MAX_JACKKNIFE;
    }

    this.y = approach(this.y, world.ground(this.x, this.z, this.y), 2.5 * dt);
    if (world.blocked(this)) {
      Object.assign(this, before);
      this.speed = Math.abs(this.speed) > 2 ? -this.speed * 0.25 : 0;
      this.slip *= -0.2;
    }

    for (const wheel of this.spinning) wheel.rotation.x += (this.speed * dt) / spec.wheelRadius;
    for (const pivot of this.steering) pivot.rotation.y = this.steer;
    this.refresh();
  }

  private trailerCentre(): THREE.Vector2 {
    const trailer = this.spec.trailer;
    if (!trailer) return new THREE.Vector2(this.x, this.z);
    const hx = this.x + Math.sin(this.heading) * trailer.hitch;
    const hz = this.z + Math.cos(this.heading) * trailer.hitch;
    return new THREE.Vector2(hx - Math.sin(this.trailerHeading) * trailer.kingpin, hz - Math.cos(this.trailerHeading) * trailer.kingpin);
  }

  private refresh() {
    if (this.cab) {
      this.cab.position.set(this.x, this.y, this.z);
      this.cab.rotation.y = this.heading;
    }
    const centre = this.trailerCentre();
    if (this.trailer) {
      this.trailer.position.set(centre.x, this.y, centre.y);
      this.trailer.rotation.y = this.trailerHeading;
    }
    let used = this.addSlices(this.cabSlices, this.x, this.z, this.heading, this.spec.width, 0);
    if (this.spec.trailer) used = this.addSlices(this.trailerSlices, centre.x, centre.y, this.trailerHeading, this.spec.trailer.width, used);
    this.colliders.length = used;
  }

  private addSlices(slices: Slice[], x: number, z: number, heading: number, width: number, start: number): number {
    let index = start;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    for (const slice of slices) {
      const mid = (slice.z0 + slice.z1) / 2;
      const half = (slice.z1 - slice.z0) / 2;
      const ex = half * Math.abs(fx) + (width / 2) * Math.abs(fz);
      const ez = half * Math.abs(fz) + (width / 2) * Math.abs(fx);
      const cx = x + fx * mid;
      const cz = z + fz * mid;
      const box = this.colliders[index] ?? new THREE.Box3();
      box.min.set(cx - ex, this.y, cz - ez);
      box.max.set(cx + ex, this.y + slice.top, cz + ez);
      this.colliders[index++] = box;
    }
    return index;
  }
}
