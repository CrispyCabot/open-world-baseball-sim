import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { CityBuilding } from '../CityBuilding.js';
import { rearReach, vehicleSpec } from '../vehicles/kinds.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import type { RoadGraph } from './RoadGraph.js';

const CRUISE = 9;
const OFF_MAP = 45;
const UNLOAD_SECONDS = 7;
const WAIT_LIMIT = 5;
const TRAFFIC_WAIT_LIMIT = 15;
const LOOK_AHEAD = 7;
const KNOCK_DV = 0.5;
const CRATES = 4;
const CRATE_SECONDS = 1.6;

interface Run {
  vehicle: Vehicle;
  storeId: string;
  door: THREE.Vector2;
  path: THREE.Vector2[];
  /** The waypoint index the truck stops at to unload. */
  stop: number;
  target: number;
  speed: number;
  waited: number;
  unloading: number;
  done: boolean;
  crates: THREE.Mesh[];
}

/**
 * Semi trucks that bring restocks: each drives in from the edge of the map along the streets, stops in the lane outside
 * the store, unloads crates to the door, then drives off the map. A truck knocked out by a crash still counts as delivered.
 */
export class RestockTrucks {
  readonly group = new THREE.Group();
  onDelivered: (storeId: string) => void = () => {};
  private readonly runs: Run[] = [];
  private readonly crate = new THREE.BoxGeometry(0.7, 0.6, 0.7);
  private readonly crateMaterial = new THREE.MeshStandardMaterial({ color: '#b58a52', roughness: 0.8 });

  constructor(private readonly graph: RoadGraph) {}

  get vehicles(): Vehicle[] {
    return this.runs.map((run) => run.vehicle);
  }

  busy(storeId: string): boolean {
    return this.runs.some((run) => run.storeId === storeId && !run.done);
  }

  /** Sends a truck to a building's curb; false when no street reaches it, and the store is filled at once instead. */
  send(storeId: string, building: CityBuilding): boolean {
    const curb = this.graph.curb(building);
    const tour = curb && this.graph.tour(curb, OFF_MAP);
    if (!tour) return false;
    const { path } = tour;
    const start = path[0];
    const stop = path[tour.stop];
    if (!start || !stop) return false;
    const spec = vehicleSpec('semiTrailer');
    const vehicle = new Vehicle(spec, '#e9e6df');
    const toward = path[1] ?? stop;
    vehicle.setPose(start.x, start.y, Math.atan2(toward.x - start.x, toward.y - start.y));
    vehicle.cruising = true;
    this.group.add(vehicle.build(true));
    const crates = Array.from({ length: CRATES }, () => {
      const mesh = new THREE.Mesh(this.crate, this.crateMaterial);
      mesh.castShadow = true;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    });
    this.runs.push({ vehicle, storeId, door: new THREE.Vector2(building.door.x, building.door.z), path, stop: tour.stop, target: 1, speed: 0, waited: 0, unloading: -1, done: false, crates });
    return true;
  }

  /** A truck stuck behind anything for a while drives on regardless, waiting longer for traffic, which nearly always moves on. */
  update(dt: number, obstacles: readonly THREE.Vector2[], traffic: readonly THREE.Vector2[]) {
    for (const run of [...this.runs]) this.step(run, dt, obstacles, traffic);
  }

  private blocked(run: Run, obstacles: readonly THREE.Vector2[]): boolean {
    const { vehicle } = run;
    const fx = Math.sin(vehicle.heading);
    const fz = Math.cos(vehicle.heading);
    return obstacles.some((point) => {
      const dx = point.x - vehicle.x;
      const dz = point.y - vehicle.z;
      const along = dx * fx + dz * fz - vehicle.spec.length / 2;
      const across = Math.abs(-dx * fz + dz * fx);
      return along > -0.5 && along < LOOK_AHEAD && across < 2.4;
    });
  }

  private step(run: Run, dt: number, obstacles: readonly THREE.Vector2[], traffic: readonly THREE.Vector2[]) {
    const { vehicle } = run;
    if (vehicle.jolt > KNOCK_DV || vehicle.wrecked || vehicle.burning) {
      if (!run.done) this.finish(run);
      vehicle.cruising = false;
      vehicle.jolt = 0;
      return;
    }
    vehicle.jolt = 0;
    if (!vehicle.cruising) return;
    if (run.unloading >= 0) {
      this.unload(run, dt);
      return;
    }
    const target = run.path[run.target];
    if (!target) {
      this.remove(run);
      return;
    }
    const stopping = run.target === run.stop;
    const left = Math.hypot(target.x - vehicle.x, target.y - vehicle.z);
    if (stopping && left < 0.4) {
      run.unloading = 0;
      run.speed = 0;
      return;
    }
    const inTraffic = this.blocked(run, traffic);
    run.waited = inTraffic || this.blocked(run, obstacles) ? run.waited + dt : 0;
    const wait = run.waited > 0 && run.waited < (inTraffic ? TRAFFIC_WAIT_LIMIT : WAIT_LIMIT);
    const desired = wait ? 0 : stopping ? Math.min(CRUISE, Math.sqrt(2 * 3 * Math.max(0, left - 0.3))) : CRUISE;
    run.speed += Math.sign(desired - run.speed) * Math.min(Math.abs(desired - run.speed), (wait ? 14 : 4) * dt);
    let travel = run.speed * dt;
    let x = vehicle.x;
    let z = vehicle.z;
    let heading = vehicle.heading;
    while (travel > 0) {
      const next = run.path[run.target];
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
      if (run.target === run.stop) {
        run.unloading = 0;
        run.speed = 0;
        break;
      }
      run.target++;
    }
    const turn = Math.atan2(Math.sin(heading - vehicle.heading), Math.cos(heading - vehicle.heading));
    vehicle.moveTo(x, z, vehicle.heading + turn * Math.min(1, dt * 5));
    vehicle.speed = run.speed;
    vehicle.slip = 0;
    vehicle.spin = 0;
    vehicle.yawRate = 0;
  }

  /** Crates slide from the back of the trailer to the door, one after another, then the truck pulls away. */
  private unload(run: Run, dt: number) {
    const was = run.unloading;
    run.unloading += dt;
    const { vehicle } = run;
    const back = rearReach(vehicle.spec);
    const rear = new THREE.Vector3(vehicle.x - Math.sin(vehicle.trailerHeading) * back, 1.3, vehicle.z - Math.cos(vehicle.trailerHeading) * back);
    const door = new THREE.Vector3(run.door.x, 0.5, run.door.y);
    run.crates.forEach((mesh, index) => {
      const t = (run.unloading - index * (CRATE_SECONDS * 0.6)) / CRATE_SECONDS;
      if (t >= 1 && (was - index * (CRATE_SECONDS * 0.6)) / CRATE_SECONDS < 1 && run.unloading < UNLOAD_SECONDS) audio.play('city.crate', { at: { x: run.door.x, z: run.door.y } });
      mesh.visible = t > 0 && t < 1 && run.unloading < UNLOAD_SECONDS;
      if (!mesh.visible) return;
      mesh.position.lerpVectors(rear, door, t % 1);
      mesh.position.y = THREE.MathUtils.lerp(1.3, 0.5, t) + Math.sin(t * Math.PI) * 0.4;
    });
    if (run.unloading < UNLOAD_SECONDS) return;
    for (const mesh of run.crates) mesh.visible = false;
    this.finish(run);
    run.unloading = -1;
    run.target = run.stop + 1;
  }

  private finish(run: Run) {
    run.done = true;
    this.onDelivered(run.storeId);
  }

  private remove(run: Run) {
    this.runs.splice(this.runs.indexOf(run), 1);
    for (const mesh of run.crates) mesh.removeFromParent();
    run.vehicle.dispose();
  }

  /** Clears wrecked trucks the player has left far behind. */
  sweep(x: number, z: number) {
    for (const run of [...this.runs]) if (!run.vehicle.cruising && Math.hypot(run.vehicle.x - x, run.vehicle.z - z) > 150) this.remove(run);
  }
}
