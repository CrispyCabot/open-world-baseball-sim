import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { createRandom } from '../random.js';
import { TOW_BED, vehicleSpec } from '../vehicles/kinds.js';
import { distanceToRect } from '../vehicles/rectMath.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import type { RoadGraph } from './RoadGraph.js';
import type { TowJob } from './TowJob.js';
import type { TowTarget } from './TowTarget.js';

const CRUISE = 9;
const OFF_MAP = 45;
const WAIT_LIMIT = 5;
const LOOK_AHEAD = 7;
const KNOCK_DV = 0.5;
const SCAN_SECONDS = 2;
/** How long a wreck sits before a truck is sent for it. */
export const DISPATCH_DELAY = 40;
export const MAX_JOBS = 2;
export const MAX_TRUCKS = 3;
export const PASS_EVERY: readonly [number, number] = [60, 150];
/** The longest vehicle a tow truck's bed takes; buses and rigs are left to clear themselves away. */
export const MAX_TOWED_LENGTH = 7.6;
/** How far from a wreck a truck's lane stop may be, and how far past it the truck pulls up. */
const STOP_REACH = 14;
const STOP_PAST = 5.5;
/** The truck hooks a wreck from its stop only when its bed is this close. */
const HOOK_REACH = 11;
const HOOK_SECONDS = 3.5;
const HOLD_SECONDS = 1;
const HIJACK_REACH = 1.6;
const HIJACK_SPEED = 3;
const SWEEP_DISTANCE = 150;

/**
 * Tow trucks: one now and then drives through the city from one edge of the map to another, and wrecks left standing a
 * while get a truck sent from the nearest edge, which pulls up beside the wreck, winches it onto its bed and drives off
 * the map with it. Trucks are never parked; one knocked out by a crash just sits until the player is far away.
 */
export class TowTrucks {
  readonly group = new THREE.Group();
  private readonly jobs: TowJob[] = [];
  private readonly seen = new Map<Vehicle, number>();
  /** Wrecks no truck can reach, never sent for again. */
  private readonly unreachable = new WeakSet<Vehicle>();
  private readonly random = createRandom(4242);
  private readonly cableMaterial = new THREE.LineBasicMaterial({ color: '#1b1b1b' });
  private clock = 0;
  private scan = SCAN_SECONDS;
  private passIn = this.passDelay();

  constructor(private readonly graph: RoadGraph) {}

  get vehicles(): Vehicle[] {
    return this.jobs.map((job) => job.truck);
  }

  /** The truck whose cab the player can climb into: stopped or crawling, running, and with nothing on its bed. */
  nearest(x: number, z: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestDistance = HIJACK_REACH;
    for (const job of this.jobs) {
      const { truck } = job;
      if (job.payload || job.hooking >= 0 || truck.wrecked || truck.burning || Math.abs(truck.speed) > HIJACK_SPEED) continue;
      const distance = distanceToRect(truck.cabRect, x, z);
      if (distance < bestDistance) {
        best = truck;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Hands a truck over to whoever stole it; whatever it was sent for waits for the next one. */
  hijack(truck: Vehicle): boolean {
    const job = this.jobs.find((candidate) => candidate.truck === truck);
    if (!job || job.payload || job.hooking >= 0) return false;
    this.jobs.splice(this.jobs.indexOf(job), 1);
    job.cable.removeFromParent();
    job.cable.geometry.dispose();
    truck.object?.removeFromParent();
    truck.cruising = false;
    truck.stop();
    return true;
  }

  /** candidates are the vehicles that may be towed right now; obstacles are ground points trucks must not drive into. */
  update(dt: number, obstacles: readonly THREE.Vector2[], candidates: () => TowTarget[]) {
    this.clock += dt;
    this.scan -= dt;
    if (this.scan <= 0) {
      this.scan = SCAN_SECONDS;
      this.dispatch(candidates());
    }
    this.passIn -= dt;
    if (this.passIn <= 0) {
      this.passIn = this.passDelay();
      this.passThrough();
    }
    for (const job of [...this.jobs]) this.step(job, dt, obstacles, candidates);
  }

  /** Clears knocked-out trucks the player has left far behind. */
  sweep(x: number, z: number) {
    for (const job of [...this.jobs]) if (!job.truck.cruising && Math.hypot(job.truck.x - x, job.truck.z - z) > SWEEP_DISTANCE) this.remove(job);
  }

  private passDelay(): number {
    return THREE.MathUtils.lerp(PASS_EVERY[0], PASS_EVERY[1], this.random());
  }

  private dispatch(targets: TowTarget[]) {
    const now = new Set(targets.map((target) => target.vehicle));
    for (const vehicle of [...this.seen.keys()]) if (!now.has(vehicle)) this.seen.delete(vehicle);
    for (const vehicle of now) if (!this.seen.has(vehicle)) this.seen.set(vehicle, this.clock);
    const sent = this.jobs.filter((job) => job.target).length;
    if (sent >= MAX_JOBS || this.jobs.length >= MAX_TRUCKS) return;
    const due = targets.find(({ vehicle }) => this.clock - (this.seen.get(vehicle) ?? this.clock) >= DISPATCH_DELAY && !this.unreachable.has(vehicle) && !this.jobs.some((job) => job.target === vehicle));
    if (!due) return;
    const stop = this.graph.stopNear(due.vehicle.x, due.vehicle.z, STOP_REACH, STOP_PAST);
    const tour = stop && this.graph.tour(stop, OFF_MAP);
    if (!tour) {
      this.unreachable.add(due.vehicle);
      return;
    }
    this.start(tour.path, tour.stop, due.vehicle);
  }

  private passThrough() {
    if (this.jobs.length >= MAX_TRUCKS) return;
    const path = this.graph.pass(this.random, OFF_MAP);
    if (path) this.start(path, -1, null);
  }

  private start(path: THREE.Vector2[], stop: number, target: Vehicle | null) {
    const spec = vehicleSpec('towTruck');
    const truck = new Vehicle(spec, spec.colors[Math.floor(this.random() * spec.colors.length)] ?? '#f2c230');
    const [first, second] = path;
    if (!first || !second) return;
    truck.setPose(first.x, first.y, Math.atan2(second.x - first.x, second.y - first.y));
    truck.cruising = true;
    this.group.add(truck.build(true));
    const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), this.cableMaterial);
    cable.visible = false;
    cable.frustumCulled = false;
    this.group.add(cable);
    this.jobs.push({ truck, path, stop, next: 1, speed: 0, waited: 0, target, hooking: -1, payload: null, from: { x: 0, z: 0, heading: 0 }, cable });
  }

  private blocked(job: TowJob, obstacles: readonly THREE.Vector2[]): boolean {
    const { truck, target } = job;
    const fx = Math.sin(truck.heading);
    const fz = Math.cos(truck.heading);
    return obstacles.some((point) => {
      const dx = point.x - truck.x;
      const dz = point.y - truck.z;
      const along = dx * fx + dz * fz - truck.spec.length / 2;
      const across = Math.abs(-dx * fz + dz * fx);
      if (along <= -0.5 || along >= LOOK_AHEAD || across >= 2.4) return false;
      return !target || !target.rects.some((rect) => distanceToRect(rect, point.x, point.y) < 0.3);
    });
  }

  private step(job: TowJob, dt: number, obstacles: readonly THREE.Vector2[], candidates: () => TowTarget[]) {
    const { truck } = job;
    if (truck.jolt > KNOCK_DV || truck.wrecked || truck.burning) {
      job.hooking = -1;
      job.cable.visible = false;
      truck.cruising = false;
    }
    truck.jolt = 0;
    if (job.payload) this.carry(job);
    if (!truck.cruising) return;
    if (job.hooking >= 0) {
      this.hook(job, dt);
      return;
    }
    const point = job.path[job.next];
    if (!point) {
      this.remove(job);
      return;
    }
    const stopping = job.next === job.stop;
    const left = Math.hypot(point.x - truck.x, point.y - truck.z);
    if (stopping && left < 0.4) {
      this.arrive(job, candidates);
      return;
    }
    job.waited = this.blocked(job, obstacles) ? job.waited + dt : 0;
    const wait = job.waited > 0 && job.waited < WAIT_LIMIT;
    const desired = wait ? 0 : stopping ? Math.min(CRUISE, Math.sqrt(2 * 3 * Math.max(0, left - 0.3))) : CRUISE;
    job.speed += Math.sign(desired - job.speed) * Math.min(Math.abs(desired - job.speed), (wait ? 14 : 4) * dt);
    let travel = job.speed * dt;
    let x = truck.x;
    let z = truck.z;
    let heading = truck.heading;
    while (travel > 0) {
      const next = job.path[job.next];
      if (!next) break;
      const remaining = Math.hypot(next.x - x, next.y - z);
      if (remaining > travel) {
        heading = Math.atan2(next.x - x, next.y - z);
        x += Math.sin(heading) * travel;
        z += Math.cos(heading) * travel;
        break;
      }
      x = next.x;
      z = next.y;
      travel -= remaining;
      if (job.next === job.stop) break;
      job.next++;
    }
    const turn = Math.atan2(Math.sin(heading - truck.heading), Math.cos(heading - truck.heading));
    truck.moveTo(x, z, truck.heading + turn * Math.min(1, dt * 5));
    truck.speed = job.speed;
    truck.slip = 0;
    truck.spin = 0;
    truck.yawRate = 0;
  }

  /** At the stop: hooks the wreck if it is still there and still fair game, otherwise just drives on and off the map. */
  private arrive(job: TowJob, candidates: () => TowTarget[]) {
    job.speed = 0;
    job.truck.speed = 0;
    job.next = job.stop + 1;
    const target = candidates().find((candidate) => candidate.vehicle === job.target);
    const bed = this.bed(job.truck);
    if (!target || Math.hypot(target.vehicle.x - bed.x, target.vehicle.z - bed.y) > HOOK_REACH) {
      if (job.target) this.unreachable.add(job.target);
      job.target = null;
      return;
    }
    const { vehicle } = target;
    const payload = new Vehicle(vehicle.spec, vehicle.paint);
    payload.look = vehicle.look;
    payload.setPose(vehicle.x, vehicle.z, vehicle.heading);
    this.group.add(payload.build(false));
    payload.restoreDamage(vehicle.damage, vehicle.wrecked, vehicle.dents);
    job.from = { x: vehicle.x, z: vehicle.z, heading: vehicle.heading };
    target.release();
    this.seen.delete(vehicle);
    job.target = null;
    job.payload = payload;
    job.hooking = 0;
    job.cable.visible = true;
  }

  /** The wreck is winched up in an arc onto the bed, turning to face the way the truck does, then the truck pulls away. */
  private hook(job: TowJob, dt: number) {
    job.hooking += dt;
    if (job.hooking >= HOOK_SECONDS && job.hooking - dt < HOOK_SECONDS) audio.play('vehicles.bump', { at: { x: job.truck.x, z: job.truck.z } });
    if (job.hooking >= HOOK_SECONDS + HOLD_SECONDS) {
      job.hooking = -1;
      job.cable.visible = false;
    }
  }

  private bed(truck: Vehicle): THREE.Vector2 {
    const center = (TOW_BED.front + TOW_BED.back) / 2;
    return new THREE.Vector2(truck.x + Math.sin(truck.heading) * center, truck.z + Math.cos(truck.heading) * center);
  }

  private carry(job: TowJob) {
    const { truck, payload } = job;
    if (!payload) return;
    const bed = this.bed(truck);
    const t = job.hooking < 0 ? 1 : Math.min(1, job.hooking / HOOK_SECONDS);
    const s = t * t * (3 - 2 * t);
    const turn = Math.atan2(Math.sin(truck.heading - job.from.heading), Math.cos(truck.heading - job.from.heading));
    const y = (truck.y + TOW_BED.y) * s + Math.sin(Math.PI * s) * 1.1;
    payload.setPose(THREE.MathUtils.lerp(job.from.x, bed.x, s), THREE.MathUtils.lerp(job.from.z, bed.y, s), job.from.heading + turn * s, y);
    if (!job.cable.visible) return;
    const winch = TOW_BED.front - 0.2;
    const reach = payload.spec.length / 2;
    const position = job.cable.geometry.getAttribute('position');
    if (!(position instanceof THREE.BufferAttribute)) return;
    position.setXYZ(0, truck.x + Math.sin(truck.heading) * winch, truck.y + 1.55, truck.z + Math.cos(truck.heading) * winch);
    position.setXYZ(1, payload.x + Math.sin(payload.heading) * reach, y + 0.55, payload.z + Math.cos(payload.heading) * reach);
    position.needsUpdate = true;
  }

  private remove(job: TowJob) {
    this.jobs.splice(this.jobs.indexOf(job), 1);
    job.truck.dispose();
    job.payload?.dispose();
    job.cable.removeFromParent();
    job.cable.geometry.dispose();
  }
}
