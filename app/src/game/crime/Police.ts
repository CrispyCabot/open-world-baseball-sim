import * as THREE from 'three';
import type { Pilot } from '../crash/Pilot.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { Vehicle } from '../vehicles/Vehicle.js';
import { Officer } from './Officer.js';
import type { PoliceTarget } from './PoliceTarget.js';
import type { PoliceWorld } from './PoliceWorld.js';
import type { SearchArea } from './SearchArea.js';
import type { StationSpot } from './StationSpot.js';
import { POLICE } from './tuning.js';

const LOOK_EVERY = 0.25;
const LEAVE_DISTANCE = 80;
const LEAVE_LIMIT = 25;

/**
 * Every officer on duty: dispatched one by one from the station, sent at the player while the police know where
 * they are and at the last place they were seen while not, then spread out to search the streets round it.
 */
export class Police {
  readonly group = new THREE.Group();
  readonly officers: Officer[] = [];
  /** Officers still to come out of the station. */
  private queued = 0;
  private untilNext = 0;
  private sinceLook = LOOK_EVERY;
  private readonly pilots: Pilot[] = [];
  private readonly searches = new Map<Officer, GroundPoint>();
  private seed = 1;

  constructor(private readonly station: StationSpot) {}

  /** True when any officer could see the player at the last look. */
  get seeing(): boolean {
    return this.officers.some((officer) => officer.sees);
  }

  get active(): boolean {
    return this.officers.length > 0 || this.queued > 0;
  }

  /** Brings the force on duty to this many officers: more come out of the station, or the farthest go back to it. */
  call(count: number, x: number, z: number) {
    const duty = this.officers.filter((officer) => !officer.leaving);
    if (count >= duty.length + this.queued) {
      this.queued = count - duty.length;
      return;
    }
    this.queued = Math.max(0, count - duty.length);
    const away = (officer: Officer) => Math.hypot(officer.x - x, officer.z - z);
    for (const officer of duty.sort((a, b) => away(b) - away(a)).slice(0, Math.max(0, duty.length - count))) {
      officer.leaving = true;
      officer.driver.replan();
    }
  }

  /** The cars the officers drive, for crashes, traffic and the minimap. */
  cars(): Vehicle[] {
    return this.officers.map((officer) => officer.car);
  }

  /** The cars being driven this frame, with the controls their officers chose. */
  driven(): Pilot[] {
    this.pilots.length = 0;
    for (const officer of this.officers) if (officer.inCar && !officer.car.wrecked) this.pilots.push({ vehicle: officer.car, control: officer.driver.control });
    return this.pilots;
  }

  /** Steps everyone; search is where the police will go, round the player's spot while live. Returns true when someone tased the player. */
  update(dt: number, target: PoliceTarget, search: SearchArea, world: PoliceWorld): boolean {
    this.dispatch(dt);
    this.sinceLook += dt;
    if (this.sinceLook >= LOOK_EVERY) {
      this.sinceLook = 0;
      for (const officer of this.officers) {
        const distance = Math.hypot(target.x - officer.x, target.z - officer.z);
        officer.sees = !officer.leaving && !officer.knockedDown && distance < world.sight && world.clear(officer.x, officer.z, target.x, target.z);
      }
    }
    let tased = false;
    for (const officer of [...this.officers]) {
      const goal = officer.leaving ? this.station.door : target.live ? target : this.searchGoal(officer, search);
      if (officer.update(dt, target, goal, world)) tased = true;
      if (officer.leaving) {
        officer.leftFor += dt;
        const away = Math.hypot(target.x - officer.x, target.z - officer.z);
        if (away > LEAVE_DISTANCE || officer.leftFor > LEAVE_LIMIT) this.remove(officer);
      }
    }
    if (target.live) this.searches.clear();
    return tased;
  }

  /** The last known spot, then a point inside the search area chosen for each officer, and another once they get there. */
  private searchGoal(officer: Officer, search: SearchArea): GroundPoint {
    let goal = this.searches.get(officer);
    if (!goal) {
      goal = { x: search.x, z: search.z };
      this.searches.set(officer, goal);
    }
    if (Math.hypot(goal.x - officer.x, goal.z - officer.z) < 8) {
      const angle = this.random() * Math.PI * 2;
      const reach = search.radius * (0.3 + 0.7 * this.random());
      goal = { x: search.x + Math.cos(angle) * reach, z: search.z + Math.sin(angle) * reach };
      this.searches.set(officer, goal);
      officer.driver.replan();
    }
    return goal;
  }

  private random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private dispatch(dt: number) {
    if (this.queued <= 0) return;
    this.untilNext -= dt;
    if (this.untilNext > 0) return;
    this.untilNext = POLICE.dispatchGap;
    this.queued--;
    const { door, heading, curb } = this.station;
    const lane = this.officers.filter((officer) => Math.hypot(officer.car.x - curb.x, officer.car.z - curb.z) < 6).length;
    const back = lane * 6.5;
    const spot = { x: curb.x - Math.sin(curb.heading) * back, z: curb.z - Math.cos(curb.heading) * back, heading: curb.heading };
    const officer = new Officer(new THREE.Vector3(door.x, 0.2, door.z), heading, spot);
    this.officers.push(officer);
    this.group.add(officer.avatar.root);
    if (officer.car.object) this.group.add(officer.car.object);
  }

  /** The wanted level is gone: nobody new comes out, officers far off vanish and the rest drive away and vanish once out of reach. */
  standDown(x: number, z: number) {
    this.queued = 0;
    for (const officer of [...this.officers]) {
      if (Math.hypot(officer.x - x, officer.z - z) > 60 || officer.carDisabled) this.remove(officer);
      else {
        officer.leaving = true;
        officer.driver.replan();
      }
    }
    this.searches.clear();
  }

  /** Takes everyone off the street at once, for jail and loading. */
  clear() {
    this.queued = 0;
    for (const officer of [...this.officers]) this.remove(officer);
    this.searches.clear();
  }

  private remove(officer: Officer) {
    const index = this.officers.indexOf(officer);
    if (index >= 0) this.officers.splice(index, 1);
    this.searches.delete(officer);
    officer.dispose();
  }
}
