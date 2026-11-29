import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { ROAD_INDICES } from '../layout.js';
import { createRandom } from '../random.js';
import { TOW_BED, vehicleSpec } from '../vehicles/kinds.js';
import { distanceToRect } from '../vehicles/rectMath.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import type { PointOfInterest } from '../worldmap/PointOfInterest.js';
import type { CurbStop } from './CurbStop.js';
import type { RoadGraph } from './RoadGraph.js';
import type { RoadNode } from './RoadNode.js';
import type { Tour } from './Tour.js';
import type { TowJob } from './TowJob.js';
import type { TowMarker } from './TowMarker.js';
import type { TowSpot } from './TowSpot.js';
import type { TowTarget } from './TowTarget.js';
import type { TowWatch } from './TowWatch.js';
import { TOW_TUNING } from './towTuning.js';

const {
  cruiseSpeed: CRUISE,
  pushAfter: PUSH_AFTER,
  pushSpeed: PUSH_SPEED,
  stuckSeconds: STUCK_SECONDS,
  stuckProgress: STUCK_PROGRESS,
  hookReach: HOOK_REACH,
  scanSeconds: SCAN_SECONDS,
} = TOW_TUNING;
const OFF_MAP = 45;
const LOOK_AHEAD = 7;
const KNOCK_DV = 0.5;
/** A jolt this hard knocks a truck out whoever caused it, such as a blast. */
const BLAST_DV = 6;
/** Knocked-out trucks allowed on top of the running ones before no more are sent. */
const KNOCKED_SPARE = 2;
/** How far from a wreck a truck's lane stop may be (FAR_REACH when no street is that close), and how far past it the truck pulls up. */
const STOP_REACH = 14;
const FAR_REACH = 120;
const STOP_PAST = 5.5;
/** Pulling up off the road, the truck stops with the wreck this far to the side of its bed. */
const PULL_UP_SIDE = 3.4;
const HOOK_SECONDS = 3.5;
const HOLD_SECONDS = 1;
const HIJACK_REACH = 1.6;
const HIJACK_SPEED = 3;
const SWEEP_DISTANCE = 150;
/** A stuck truck's new spot is sampled every SPOT_STEP m along its way out and kept this clear of traffic, tow trucks and the player. */
const SPOT_STEP = 8;
const SPOT_CLEAR = 7;
const SPOT_TRUCKS = 10;
const SPOT_PLAYER = 20;
const SIGHT = 220;

/**
 * Tow trucks: one now and then drives through the city from one edge of the map to another, and wrecks left standing a
 * while get trucks sent in proportion to how many are waiting. Each truck claims a wreck, shoves its way there, winches it
 * onto its bed and drives off the map; one stuck too long has the wreck put on its bed and jumps ahead along its way out.
 */
export class TowTrucks {
  readonly group = new THREE.Group();
  private readonly jobs: TowJob[] = [];
  private readonly seen = new Map<Vehicle, number>();
  /** Wrecks no street reaches, never sent for again. */
  private readonly unreachable = new WeakSet<Vehicle>();
  private readonly random = createRandom(4242);
  private readonly cableMaterial = new THREE.LineBasicMaterial({ color: '#1b1b1b' });
  private readonly nodes: RoadNode[];
  private readonly frustum = new THREE.Frustum();
  private readonly view = new THREE.Matrix4();
  private readonly sphere = new THREE.Sphere(new THREE.Vector3(), 5);
  private readonly eye = new THREE.Vector3();
  private clock = 0;
  private scan = SCAN_SECONDS;
  private passIn = this.passDelay();

  constructor(private readonly graph: RoadGraph) {
    this.nodes = ROAD_INDICES.flatMap((a) => ROAD_INDICES.flatMap((b) => graph.node(a, b) ?? [])).filter((node) => graph.neighbours(node).length > 0);
  }

  get vehicles(): Vehicle[] {
    return this.jobs.map((job) => job.truck);
  }

  markers(): TowMarker[] {
    return this.jobs.map(({ truck, target, payload }) => ({ x: truck.x, z: truck.z, working: !!(target || payload), running: truck.cruising }));
  }

  mapPoints(): PointOfInterest[] {
    return this.jobs.map(({ truck, target, payload }, n) => ({
      id: `tow:${n}`,
      kind: 'towTruck',
      label: 'Tow truck',
      detail: !truck.cruising ? 'Knocked out' : payload ? 'Towing a wreck away' : target ? 'On its way to a wreck' : 'Passing through',
      x: truck.x,
      z: truck.z,
    }));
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

  /** candidates are the vehicles that may be towed right now; obstacles are ground points trucks should not drive into. */
  update(dt: number, obstacles: readonly THREE.Vector2[], candidates: () => TowTarget[], watch: TowWatch) {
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
    for (const job of [...this.jobs]) this.step(job, dt, obstacles, candidates, watch);
  }

  /** Clears knocked-out trucks the player has left far behind. */
  sweep(x: number, z: number) {
    for (const job of [...this.jobs]) if (!job.truck.cruising && Math.hypot(job.truck.x - x, job.truck.z - z) > SWEEP_DISTANCE) this.remove(job);
  }

  private passDelay(): number {
    return THREE.MathUtils.lerp(TOW_TUNING.passEvery[0], TOW_TUNING.passEvery[1], this.random());
  }

  private full(): boolean {
    return this.jobs.filter((job) => job.truck.cruising).length >= TOW_TUNING.maxTrucks || this.jobs.length >= TOW_TUNING.maxTrucks + KNOCKED_SPARE;
  }

  /** Free trucks claim the closest wreck that is due, then one more truck is sent while too few are out for the wrecks waiting. */
  private dispatch(targets: TowTarget[]) {
    const now = new Set(targets.map((target) => target.vehicle));
    for (const vehicle of [...this.seen.keys()]) if (!now.has(vehicle)) this.seen.delete(vehicle);
    for (const vehicle of now) if (!this.seen.has(vehicle)) this.seen.set(vehicle, this.clock);
    for (const job of this.jobs) {
      if (!job.target) continue;
      job.missing = now.has(job.target) ? 0 : job.missing + SCAN_SECONDS;
      if (job.missing >= TOW_TUNING.lostAfter) this.drop(job);
    }
    const delay = targets.length >= TOW_TUNING.pileUp ? TOW_TUNING.pileUpDelay : TOW_TUNING.dispatchDelay;
    const due = targets.filter(({ vehicle }) => this.clock - (this.seen.get(vehicle) ?? this.clock) >= delay && !this.unreachable.has(vehicle));
    const open = () => due.filter(({ vehicle }) => !this.jobs.some((job) => job.target === vehicle));
    for (const job of this.jobs) {
      const { truck } = job;
      if (!truck.cruising || job.target || job.payload || job.hooking >= 0) continue;
      const away = (target: TowTarget) => Math.hypot(target.vehicle.x - truck.x, target.vehicle.z - truck.z);
      const closest = open().sort((a, b) => away(a) - away(b))[0];
      if (closest) this.claim(job, closest.vehicle);
    }
    const working = this.jobs.filter((job) => job.target).length;
    const wanted = Math.min(TOW_TUNING.maxTowJobs, Math.ceil(due.length / TOW_TUNING.wrecksPerTruck));
    if (working >= wanted || this.full()) return;
    const oldest = open().sort((a, b) => (this.seen.get(a.vehicle) ?? 0) - (this.seen.get(b.vehicle) ?? 0))[0];
    if (!oldest) return;
    const stop = this.stopFor(oldest.vehicle);
    const tour = stop && this.graph.tour(stop, OFF_MAP);
    if (!tour) {
      this.unreachable.add(oldest.vehicle);
      return;
    }
    this.start(tour.path, tour.stop, oldest.vehicle);
  }

  private stopFor(vehicle: Vehicle): CurbStop | null {
    return this.graph.stopNear(vehicle.x, vehicle.z, STOP_REACH, STOP_PAST) ?? this.graph.stopNear(vehicle.x, vehicle.z, FAR_REACH, STOP_PAST);
  }

  /** Sends a truck already out to a wreck: from where it is to a corner near and ahead of it, along the streets to the stop and out. */
  private claim(job: TowJob, vehicle: Vehicle) {
    const stop = this.stopFor(vehicle);
    const exit = stop && this.graph.tour(stop, OFF_MAP);
    if (!stop || !exit) return;
    const { truck } = job;
    const fx = Math.sin(truck.heading);
    const fz = Math.cos(truck.heading);
    const score = (node: RoadNode) => Math.hypot(node.x - truck.x, node.z - truck.z) + ((node.x - truck.x) * fx + (node.z - truck.z) * fz < 0 ? 30 : 0);
    const ban: [RoadNode, RoadNode] = [stop.from, stop.to];
    for (const start of [...this.nodes].sort((a, b) => score(a) - score(b)).slice(0, 4)) {
      const into = this.graph.route(start, stop.from, ban);
      if (!into) continue;
      const lane = this.graph.lane([...into, stop.to]);
      lane.pop();
      this.retask(job, { path: [new THREE.Vector2(truck.x, truck.z), ...lane, ...exit.path.slice(exit.stop)], stop: lane.length + 1 }, vehicle);
      return;
    }
  }

  private retask(job: TowJob, tour: Tour, target: Vehicle) {
    job.path = tour.path;
    job.stop = tour.stop;
    job.next = 1;
    job.target = target;
    job.missing = 0;
    job.retry = 0;
    this.reset(job);
  }

  private reset(job: TowJob) {
    job.progress = Infinity;
    job.stuck = 0;
    job.waited = 0;
  }

  /** The truck lets its wreck go and carries on along its way out, free to claim another. */
  private drop(job: TowJob) {
    job.target = null;
    job.missing = 0;
    if (job.next <= job.stop) job.stop = -1;
  }

  private passThrough() {
    if (this.full()) return;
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
    this.jobs.push({
      truck,
      path,
      stop,
      next: 1,
      speed: 0,
      waited: 0,
      target,
      hooking: -1,
      payload: null,
      from: { x: 0, z: 0, heading: 0 },
      cable,
      progress: Infinity,
      stuck: 0,
      missing: 0,
      retry: 0,
      health: truck.damage,
    });
  }

  private inLane(truck: Vehicle, x: number, z: number): boolean {
    const fx = Math.sin(truck.heading);
    const fz = Math.cos(truck.heading);
    const dx = x - truck.x;
    const dz = z - truck.z;
    const along = dx * fx + dz * fz - truck.spec.length / 2;
    return along > -0.5 && along < LOOK_AHEAD && Math.abs(-dx * fz + dz * fx) < 2.4;
  }

  /** What stands in the lane just ahead, other than the truck's own wreck: the player, who is always waited for, anything else, or nothing. */
  private blocker(job: TowJob, obstacles: readonly THREE.Vector2[], watch: TowWatch): 'player' | 'other' | null {
    const { truck, target } = job;
    let found: 'player' | 'other' | null = null;
    for (const point of obstacles) {
      if (!this.inLane(truck, point.x, point.y)) continue;
      if (target?.rects.some((rect) => distanceToRect(rect, point.x, point.y) < 0.3)) continue;
      const player = watch.onFoot ? Math.hypot(point.x - watch.x, point.y - watch.z) < 0.5 : !!watch.driving?.rects.some((rect) => distanceToRect(rect, point.x, point.y) < 0.3);
      if (player) return 'player';
      found = 'other';
    }
    return found;
  }

  /** On the way in, the truck's own wreck is in the lane ahead and close enough to hook from here. */
  private reached(job: TowJob): boolean {
    const { truck, target } = job;
    if (!target || job.next > job.stop || job.retry > 0 || Math.hypot(target.x - truck.x, target.z - truck.z) > HOOK_REACH + truck.reach) return false;
    const bed = this.bed(truck);
    return Math.hypot(target.x - bed.x, target.z - bed.y) <= HOOK_REACH && target.points().some((point) => this.inLane(truck, point.x, point.y));
  }

  private touchedByPlayer(truck: Vehicle, watch: TowWatch): boolean {
    const car = watch.driving;
    return !!car && Math.hypot(car.x - truck.x, car.z - truck.z) < car.reach + truck.reach + 1;
  }

  private knock(job: TowJob) {
    job.hooking = -1;
    job.cable.visible = false;
    job.truck.cruising = false;
    job.target = null;
  }

  private step(job: TowJob, dt: number, obstacles: readonly THREE.Vector2[], candidates: () => TowTarget[], watch: TowWatch) {
    const { truck } = job;
    const touched = this.touchedByPlayer(truck, watch);
    if (truck.cruising && (truck.wrecked || truck.burning || (truck.jolt > KNOCK_DV && (touched || truck.jolt > BLAST_DV)))) this.knock(job);
    if (truck.cruising && !touched) truck.damage = job.health;
    job.health = truck.damage;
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
    job.retry -= dt;
    if (this.reached(job)) {
      job.next = job.stop;
      this.arrive(job, candidates);
      return;
    }
    const stopping = job.next === job.stop;
    const left = Math.hypot(point.x - truck.x, point.y - truck.z);
    if (stopping && left < 0.4) {
      if (job.retry <= 0) this.arrive(job, candidates);
      return;
    }
    const blocker = this.blocker(job, obstacles, watch);
    job.waited = blocker ? job.waited + dt : 0;
    if (blocker !== 'player' && this.stalled(job, left, dt) && this.unstick(job, obstacles, candidates, watch)) return;
    const hold = blocker === 'player' || (blocker === 'other' && job.waited < PUSH_AFTER);
    const desired = hold ? 0 : blocker ? PUSH_SPEED : stopping ? Math.min(CRUISE, Math.sqrt(2 * 3 * Math.max(0, left - 0.3))) : CRUISE;
    job.speed += Math.sign(desired - job.speed) * Math.min(Math.abs(desired - job.speed), (hold ? 14 : 4) * dt);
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
      job.progress = Infinity;
      job.stuck = 0;
    }
    const turn = Math.atan2(Math.sin(heading - truck.heading), Math.cos(heading - truck.heading));
    truck.moveTo(x, z, truck.heading + turn * Math.min(1, dt * 5));
    truck.speed = job.speed;
    truck.slip = 0;
    truck.spin = 0;
    truck.yawRate = 0;
  }

  /** Whether the truck has come no closer to its next waypoint for too long; after a failed rescue it tries again a second later. */
  private stalled(job: TowJob, left: number, dt: number): boolean {
    if (left < job.progress - STUCK_PROGRESS) {
      job.progress = left;
      job.stuck = 0;
      return false;
    }
    job.stuck += dt;
    if (job.stuck < STUCK_SECONDS) return false;
    job.stuck = STUCK_SECONDS - 1;
    return true;
  }

  /**
   * A stuck truck takes its wreck straight onto the bed and moves to a clear spot further along its way out, out of the
   * player's sight where it can; with no clear spot and nobody watching it is simply gone.
   */
  private unstick(job: TowJob, obstacles: readonly THREE.Vector2[], candidates: () => TowTarget[], watch: TowWatch): boolean {
    const target = job.target ? candidates().find((candidate) => candidate.vehicle === job.target) : null;
    if (job.target && !target) return false;
    const spot = this.safeSpot(job, job.target ? job.stop + 1 : job.next, obstacles, watch);
    if (!spot) {
      if (this.visible(job.truck.x, job.truck.z, watch)) return false;
      if (target) this.release(target);
      this.remove(job);
      return true;
    }
    if (target) this.load(job, target, true);
    job.truck.moveTo(spot.x, spot.z, spot.heading);
    job.path = [new THREE.Vector2(spot.x, spot.z), ...job.path.slice(spot.next)];
    job.next = 1;
    job.stop = -1;
    job.speed = 0;
    job.truck.speed = 0;
    this.reset(job);
    if (job.payload) this.carry(job);
    return true;
  }

  /** The first clear point along the path from waypoint from on, preferring one the player cannot see. */
  private safeSpot(job: TowJob, from: number, obstacles: readonly THREE.Vector2[], watch: TowWatch): TowSpot | null {
    let fallback: TowSpot | null = null;
    for (let k = Math.max(0, from); k < job.path.length - 1; k++) {
      const a = job.path[k];
      const b = job.path[k + 1];
      if (!a || !b) continue;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const heading = Math.atan2(b.x - a.x, b.y - a.y);
      for (let d = 0; d < length; d += SPOT_STEP) {
        const x = a.x + ((b.x - a.x) * d) / length;
        const z = a.y + ((b.y - a.y) * d) / length;
        if (!this.clear(job, x, z, obstacles, watch)) continue;
        const spot = { x, z, heading, next: k + 1 };
        if (!this.visible(x, z, watch)) return spot;
        fallback ??= spot;
      }
    }
    return fallback;
  }

  private clear(job: TowJob, x: number, z: number, obstacles: readonly THREE.Vector2[], watch: TowWatch): boolean {
    if (Math.hypot(x - watch.x, z - watch.z) < SPOT_PLAYER) return false;
    if (this.jobs.some((other) => other !== job && Math.hypot(other.truck.x - x, other.truck.z - z) < SPOT_TRUCKS)) return false;
    return !obstacles.some((point) => Math.abs(point.x - x) < SPOT_CLEAR && Math.abs(point.y - z) < SPOT_CLEAR && Math.hypot(point.x - x, point.y - z) < SPOT_CLEAR);
  }

  private visible(x: number, z: number, watch: TowWatch): boolean {
    const { camera } = watch;
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    if (Math.hypot(this.eye.x - x, this.eye.z - z) > SIGHT) return false;
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.sphere.center.set(x, 1.5, z);
    return this.frustum.intersectsSphere(this.sphere);
  }

  /** At the stop: hooks the wreck if it is in reach, pulls up beside it if not, and waits while it is not fair game. */
  private arrive(job: TowJob, candidates: () => TowTarget[]) {
    job.speed = 0;
    job.truck.speed = 0;
    const target = candidates().find((candidate) => candidate.vehicle === job.target);
    if (!target) {
      job.retry = 0.5;
      return;
    }
    const { truck } = job;
    const { vehicle } = target;
    const bed = this.bed(truck);
    if (Math.hypot(vehicle.x - bed.x, vehicle.z - bed.y) > HOOK_REACH) {
      job.path.splice(job.stop + 1, 0, this.pullUp(truck, vehicle));
      job.stop++;
      job.next = job.stop;
      this.reset(job);
      return;
    }
    job.next = job.stop + 1;
    this.load(job, target, false);
    job.hooking = 0;
    job.cable.visible = true;
  }

  /** Off the road, straight for the wreck: the spot that leaves it beside the bed. */
  private pullUp(truck: Vehicle, wreck: Vehicle): THREE.Vector2 {
    const dx = wreck.x - truck.x;
    const dz = wreck.z - truck.z;
    const length = Math.hypot(dx, dz);
    const fx = length > 0.5 ? dx / length : Math.sin(truck.heading);
    const fz = length > 0.5 ? dz / length : Math.cos(truck.heading);
    const behind = -(TOW_BED.front + TOW_BED.back) / 2;
    return new THREE.Vector2(wreck.x - fz * PULL_UP_SIDE + fx * behind, wreck.z + fx * PULL_UP_SIDE + fz * behind);
  }

  /** Puts a copy of the wreck in its place, to winch up or straight on the bed, and takes the wreck out of the world. */
  private load(job: TowJob, target: TowTarget, onBed: boolean) {
    const { vehicle } = target;
    const payload = new Vehicle(vehicle.spec, vehicle.paint);
    payload.look = vehicle.look;
    payload.setPose(vehicle.x, vehicle.z, vehicle.heading);
    this.group.add(payload.build(false));
    payload.restoreDamage(vehicle.damage, vehicle.wrecked, vehicle.dents);
    job.from = { x: vehicle.x, z: vehicle.z, heading: onBed ? job.truck.heading : vehicle.heading };
    this.release(target);
    job.target = null;
    job.payload = payload;
  }

  private release(target: TowTarget) {
    target.release();
    this.seen.delete(target.vehicle);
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
