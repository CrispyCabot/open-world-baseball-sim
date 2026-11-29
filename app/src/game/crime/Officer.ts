import * as THREE from 'three';
import { Avatar } from '../Avatar.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import { Player } from '../Player.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import { LightBar, POLICE_CAR } from './policeCar.js';
import { PoliceDriver } from './PoliceDriver.js';
import type { PoliceTarget } from './PoliceTarget.js';
import type { PoliceWorld } from './PoliceWorld.js';
import { POLICE } from './tuning.js';

const OFFICER_SPEED = 38;
const BOARD_REACH = 2.4;
const GET_OUT = 14;
/** Metres from its goal at which a car holding a crossing stops and waits. */
const HOLD_REACH = 10;
/** Close enough, any car in sight goes straight at the player, whatever its job. */
const RAM_REACH = 22;
const SPREAD = 2.5;
const PERSONAL_SPACE = 1.4;
/** Inside a parking garage a car takes the ramps and the turns between them at this pace. */
const GARAGE_PACE = 8;
/** Height gaps below this count as one level: on foot the officer can reach and tase the player. */
const SAME_LEVEL = 1.6;
const STILL = { x: 0, z: 0 } as const;
const OFFICER_LOOK = { skin: '#c98d63', hair: '#2a1e17', hairStyle: 'short', facialHair: 'none', shirt: '#1d2d52', pants: '#141c33', shoes: '#0f1012', cap: true, capColor: '#141c33' } as const;

export type OfficerState = 'boarding' | 'driving' | 'onFoot' | 'down';
/** chase goes at the player, cutoff heads for a crossing ahead of them, search sweeps the search area, hold waits at a way out of it. */
export type OfficerRole = 'chase' | 'cutoff' | 'search' | 'hold';

/** One officer and their police car: walks to it, drives it at the player, gets out to chase on foot and tases on touch. */
export class Officer {
  readonly body: Player;
  readonly avatar = new Avatar();
  readonly car: Vehicle;
  readonly lights = new LightBar();
  readonly driver: PoliceDriver;
  state: OfficerState = 'boarding';
  /** Gun hits the car has taken; three put it out of action. */
  hits = 0;
  /** True once the wanted level is cleared: they head off and are removed out of sight. */
  leaving = false;
  leftFor = 0;
  /** Whether this officer could see the player at the last look. */
  sees = false;
  role: OfficerRole = 'chase';
  /** Which side of the player to come up on, -1 to 1, so a pack spreads out instead of piling into one spot. */
  side = 0;
  /** Where they stand guard at a roadblock, or null while free to chase. */
  post: GroundPoint | null = null;
  private down = 0;
  private blockedFor = 0;
  private sidestep = 0;
  private readonly wish = new THREE.Vector2();
  private readonly lead = { x: 0, z: 0 };

  /** Starts on foot at `start` beside the car parked at `spot`; a patrol starts at the wheel, already on the road. */
  constructor(start: THREE.Vector3, heading: number, spot: { x: number; z: number; heading: number }, patrol = false, stagger = 0) {
    this.driver = new PoliceDriver(stagger);
    this.body = new Player(patrol ? new THREE.Vector3(spot.x, 0.2, spot.z) : start);
    this.body.heading = heading;
    this.body.speed = OFFICER_SPEED;
    this.avatar.setAppearance({ ...OFFICER_LOOK });
    this.car = new Vehicle(POLICE_CAR, POLICE_CAR.colors[0] ?? '#f1f2f4');
    this.car.setPose(spot.x, spot.z, spot.heading);
    this.car.build(true);
    this.car.attach(this.lights.group);
    if (patrol) this.getIn();
    this.place();
  }

  get inCar(): boolean {
    return this.state === 'driving';
  }

  get knockedDown(): boolean {
    return this.state === 'down';
  }

  get x(): number {
    return this.inCar ? this.car.x : this.body.position.x;
  }

  get z(): number {
    return this.inCar ? this.car.z : this.body.position.z;
  }

  get y(): number {
    return this.inCar ? this.car.y : this.body.position.y;
  }

  /** The car can no longer chase: burning, wrecked or shot out. */
  get carDisabled(): boolean {
    return this.car.wrecked || this.car.burning || this.hits >= POLICE.hitsToDisable;
  }

  knockDown() {
    if (this.inCar) this.getOut([]);
    this.state = 'down';
    this.down = POLICE.knockedDown;
    this.body.velocity.set(0, 0, 0);
  }

  /** Steps the officer towards goal, where the police think the player is; true when they tase the player this frame. */
  update(dt: number, target: PoliceTarget, goal: GroundPoint, world: PoliceWorld, mates: readonly Officer[]): boolean {
    this.lights.update(dt, !this.carDisabled);
    if (this.state === 'down') {
      this.down -= dt;
      if (this.down <= 0) this.state = 'onFoot';
      this.pose(dt, 1);
      return false;
    }
    const distance = Math.hypot(target.x - this.x, target.z - this.z);
    const level = Math.abs(target.y - this.y) < SAME_LEVEL;
    const fleeing = target.vehicle !== null && (distance > 10 || Math.abs(target.vehicle.speed) > 6);
    const climb = this.leaving ? null : world.garageStep(this.x, this.y, this.z, target.x, target.y, target.z);
    if (this.state === 'driving') {
      const chasing = !this.leaving && target.live && !target.vehicle && level && Math.abs(this.car.speed) < 9;
      const near = chasing && distance < GET_OUT;
      const roundabout = chasing && this.sees && distance < 40 && this.driver.routeLength > distance * 2.2 + 25;
      if (this.carDisabled || near || roundabout) {
        this.getOut(world.colliders(this.car.x, this.car.z, 6));
        return false;
      }
      if (climb) {
        this.driver.update(dt, this.car, climb, STILL, climb.inside, world.graph, world.traffic, 0, climb.inside ? GARAGE_PACE : Infinity);
        this.body.position.set(this.car.x, this.car.y, this.car.z);
        return false;
      }
      this.lead.x = target.vx;
      this.lead.z = target.vz;
      const direct = !this.leaving && this.sees && (distance < RAM_REACH || (this.role === 'chase' && distance < 45));
      const waiting = !direct && !this.leaving && (this.role === 'hold' || this.role === 'cutoff') && Math.hypot(goal.x - this.car.x, goal.z - this.car.z) < HOLD_REACH;
      if (waiting) this.driver.hold(this.car);
      else this.driver.update(dt, this.car, goal, this.lead, direct, world.graph, world.traffic, this.side);
      if (direct && !target.vehicle) this.driver.control.throttle = Math.min(this.driver.control.throttle, this.car.speed > Math.max(4, distance - 4) ? -1 : 1);
      this.body.position.set(this.car.x, this.car.y, this.car.z);
      return false;
    }
    const boarding = this.state === 'boarding' || (!this.post && !this.carDisabled && (fleeing || this.leaving));
    this.state = boarding ? 'boarding' : 'onFoot';
    const aim = boarding ? this.door() : (climb ?? goal);
    const { position } = this.body;
    this.wish.set(aim.x - position.x, aim.z - position.z);
    const far = this.wish.length();
    if (far > 0.05) this.wish.divideScalar(far);
    if (!boarding && !this.post && target.live && far > 4) this.spread(far);
    if (!boarding) this.giveWay(mates);
    this.sidestep = Math.max(0, this.sidestep - dt);
    if (this.sidestep > 0) this.wish.set(-this.wish.y, this.wish.x);
    const colliders = world.colliders(position.x, position.z, 4);
    if (!boarding) colliders.push(...this.car.colliders);
    this.body.surface = world.surface;
    this.body.update(dt, this.wish, true, false, () => false, () => false, colliders);
    const moving = Math.hypot(this.body.velocity.x, this.body.velocity.z);
    this.blockedFor = far > 1 && moving < 1.5 ? this.blockedFor + dt : 0;
    if (this.blockedFor > 0.4) {
      this.blockedFor = 0;
      this.sidestep = 0.9;
    }
    this.pose(dt, 0);
    if (boarding && Math.hypot(this.car.x - position.x, this.car.z - position.z) < BOARD_REACH + this.car.spec.width / 2) {
      if (this.carDisabled) this.state = 'onFoot';
      else this.getIn();
      return false;
    }
    return !this.leaving && target.live && !target.vehicle && Math.abs(target.y - position.y) < SAME_LEVEL && Math.hypot(target.x - position.x, target.z - position.z) < POLICE.taseReach;
  }

  /** Comes at the player from their own side, so officers on foot close in round them instead of in a line. */
  private spread(far: number) {
    const bend = (this.side * SPREAD) / far;
    const { x, y } = this.wish;
    this.wish.set(x - y * bend, y + x * bend).normalize();
  }

  /** Steps round other officers on foot rather than walking into them. */
  private giveWay(mates: readonly Officer[]) {
    const { position } = this.body;
    for (const mate of mates) {
      if (mate === this || mate.inCar) continue;
      const dx = position.x - mate.body.position.x;
      const dz = position.z - mate.body.position.z;
      const apart = Math.hypot(dx, dz);
      if (apart < 0.01 || apart > PERSONAL_SPACE) continue;
      const push = (PERSONAL_SPACE - apart) / PERSONAL_SPACE / apart;
      this.wish.x += dx * push;
      this.wish.y += dz * push;
    }
    if (this.wish.length() > 1) this.wish.normalize();
  }

  private door(): GroundPoint {
    const { car } = this;
    const reach = car.spec.width / 2 + 0.8;
    return { x: car.x + Math.cos(car.heading) * reach, z: car.z - Math.sin(car.heading) * reach };
  }

  private getIn() {
    this.state = 'driving';
    this.avatar.root.visible = false;
    this.driver.replan();
  }

  private getOut(colliders: readonly THREE.Box3[]) {
    const { car } = this;
    const spot = new THREE.Vector3();
    for (const side of [1, -1]) {
      const reach = side * (car.spec.width / 2 + 0.7);
      spot.set(car.x + Math.cos(car.heading) * reach, car.y, car.z - Math.sin(car.heading) * reach);
      if (this.body.fits(spot, colliders)) break;
    }
    this.body.placeAt(spot, car.heading);
    car.stop();
    this.state = 'onFoot';
    this.avatar.root.visible = true;
  }

  private place() {
    this.avatar.root.position.copy(this.body.position);
    this.avatar.root.rotation.y = this.body.heading;
  }

  private pose(dt: number, lying: number) {
    this.place();
    this.avatar.diving(lying);
    const { velocity } = this.body;
    this.avatar.update(dt, lying ? 0 : Math.hypot(velocity.x, velocity.z), false, false);
  }

  dispose() {
    this.lights.dispose();
    this.car.dispose();
    this.avatar.root.removeFromParent();
    this.avatar.root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      const materials: THREE.Material[] = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) material.dispose();
    });
  }
}
