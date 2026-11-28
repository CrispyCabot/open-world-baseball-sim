import * as THREE from 'three';
import type { CameraView } from './CameraView.js';

const MIN_DISTANCE = 2.2;
const MAX_DISTANCE = 14;
const MIN_PITCH = -0.45;
const MAX_PITCH = 1.25;
const VIEW_BLEND_TIME = 0.45;

/** Third-person orbit that pulls in when a wall is between it and the player. */
export class CameraRig {
  yaw = 0;
  pitch = 0.28;
  /** Multiplies the orbit distance, so a bus gets a wider view than a person. */
  scale = 1;
  private idle = 0;
  private distance = 5.5;
  private actual = 5.5;
  private readonly focus = new THREE.Vector3();
  private readonly ray = new THREE.Ray();
  private readonly hit = new THREE.Vector3();
  private readonly fixed: CameraView = { from: new THREE.Vector3(), at: new THREE.Vector3() };
  private readonly lookTarget = new THREE.Vector3();
  private viewBlend = 0;
  private fixedFov: number | null = null;

  constructor(readonly camera: THREE.PerspectiveCamera) {}

  look(dx: number, dy: number, sensitivity: number) {
    if (dx !== 0 || dy !== 0) this.idle = 0;
    this.yaw -= dx * sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * sensitivity, MIN_PITCH, MAX_PITCH);
  }

  get zoomDistance(): number {
    return this.distance;
  }

  set zoomDistance(distance: number) {
    this.distance = THREE.MathUtils.clamp(distance, MIN_DISTANCE, MAX_DISTANCE);
    this.actual = this.distance;
  }

  zoom(steps: number) {
    this.distance = THREE.MathUtils.clamp(this.distance * Math.pow(1.12, steps), MIN_DISTANCE, MAX_DISTANCE);
  }

  /** Swings round behind a vehicle once the mouse has been still for a moment. */
  follow(heading: number, dt: number) {
    if (this.idle < 1.2) return;
    const target = heading + Math.PI;
    this.yaw += Math.atan2(Math.sin(target - this.yaw), Math.cos(target - this.yaw)) * Math.min(1, dt * 2.5);
  }

  /** Forward on the ground plane, for turning stick input into world movement. */
  forward(): THREE.Vector2 {
    return new THREE.Vector2(-Math.sin(this.yaw), -Math.cos(this.yaw));
  }

  /** The field of view to use: the game's own, eased toward a fixed view's while the camera is on it. */
  fov(base: number): number {
    if (this.fixedFov === null) return base;
    return THREE.MathUtils.lerp(base, this.fixedFov, THREE.MathUtils.smoothstep(this.viewBlend, 0, 1));
  }

  /** Orbits the target; while a fixed view is given the camera eases onto it, and back to the orbit once it is gone. */
  update(dt: number, target: THREE.Vector3, height: number, obstacles: readonly THREE.Box3[], view: CameraView | null = null) {
    this.idle += dt;
    const lift = height * 0.85 + 0.25;
    this.focus.lerp(new THREE.Vector3(target.x, target.y + lift, target.z), this.focus.lengthSq() === 0 ? 1 : Math.min(1, dt * 14));

    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    this.ray.set(this.focus, offset);
    let reach = this.distance * this.scale;
    for (const box of obstacles) {
      if (box.containsPoint(this.focus)) continue;
      if (this.ray.intersectBox(box, this.hit)) reach = Math.min(reach, this.focus.distanceTo(this.hit) - 0.3);
    }
    reach = Math.max(0.6, reach);
    this.actual = reach < this.actual ? reach : this.actual + (reach - this.actual) * Math.min(1, dt * 3);

    this.camera.position.copy(this.focus).addScaledVector(offset, this.actual);
    this.camera.position.y = Math.max(0.3, this.camera.position.y);

    if (view) {
      this.fixed.from.copy(view.from);
      this.fixed.at.copy(view.at);
      this.fixedFov = view.fov ?? null;
    }
    this.viewBlend = THREE.MathUtils.clamp(this.viewBlend + (view ? dt : -dt) / VIEW_BLEND_TIME, 0, 1);
    const blend = THREE.MathUtils.smoothstep(this.viewBlend, 0, 1);
    this.camera.position.lerp(this.fixed.from, blend);
    this.camera.lookAt(this.lookTarget.lerpVectors(this.focus, this.fixed.at, blend));
  }
}
