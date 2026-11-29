import * as THREE from 'three';
import { Avatar } from '../Avatar.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import { Player } from '../Player.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import { LightBar, POLICE_CAR } from './policeCar.js';
import { PoliceDriver } from './PoliceDriver.js';
import type { PoliceTarget } from './PoliceTarget.js';
import type { PoliceWorld } from './PoliceWorld.js';

const OFFICER_SPEED = 38;
const BOARD_REACH = 2.4;
const GET_OUT = 14;
const TASE_REACH = 1.0;
const KNOCKED_DOWN = 6;
const HITS_TO_DISABLE = 3;
const OFFICER_LOOK = { skin: '#c98d63', hair: '#2a1e17', hairStyle: 'short', facialHair: 'none', shirt: '#1d2d52', pants: '#141c33', shoes: '#0f1012', cap: true, capColor: '#141c33' } as const;

export type OfficerState = 'boarding' | 'driving' | 'onFoot' | 'down';

/** One officer and their police car: walks to it, drives it at the player, gets out to chase on foot and tases on touch. */
export class Officer {
  readonly body: Player;
  readonly avatar = new Avatar();
  readonly car: Vehicle;
  readonly lights = new LightBar();
  readonly driver = new PoliceDriver();
  state: OfficerState = 'boarding';
  /** Gun hits the car has taken; three put it out of action. */
  hits = 0;
  /** True once the wanted level is cleared: they head off and are removed out of sight. */
  leaving = false;
  leftFor = 0;
  /** Whether this officer could see the player at the last look. */
  sees = false;
  private down = 0;
  private blockedFor = 0;
  private sidestep = 0;
  private readonly wish = new THREE.Vector2();
  private readonly lead = { x: 0, z: 0 };

  constructor(door: THREE.Vector3, heading: number, spot: { x: number; z: number; heading: number }) {
    this.body = new Player(door);
    this.body.heading = heading;
    this.body.speed = OFFICER_SPEED;
    this.avatar.setAppearance({ ...OFFICER_LOOK });
    this.car = new Vehicle(POLICE_CAR, POLICE_CAR.colors[0] ?? '#f1f2f4');
    this.car.setPose(spot.x, spot.z, spot.heading);
    this.car.build(true);
    this.car.attach(this.lights.group);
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

  /** The car can no longer chase: burning, wrecked or shot out. */
  get carDisabled(): boolean {
    return this.car.wrecked || this.car.burning || this.hits >= HITS_TO_DISABLE;
  }

  knockDown() {
    if (this.inCar) this.getOut([]);
    this.state = 'down';
    this.down = KNOCKED_DOWN;
    this.body.velocity.set(0, 0, 0);
  }

  /** Steps the officer towards goal, where the police think the player is; true when they tase the player this frame. */
  update(dt: number, target: PoliceTarget, goal: GroundPoint, world: PoliceWorld): boolean {
    this.lights.update(dt, !this.carDisabled);
    if (this.state === 'down') {
      this.down -= dt;
      if (this.down <= 0) this.state = 'onFoot';
      this.pose(dt, 1);
      return false;
    }
    const distance = Math.hypot(target.x - this.x, target.z - this.z);
    const fleeing = target.vehicle !== null && (distance > 10 || Math.abs(target.vehicle.speed) > 6);
    if (this.state === 'driving') {
      const near = !this.leaving && target.live && !target.vehicle && distance < GET_OUT && Math.abs(this.car.speed) < 9;
      if (this.carDisabled || near) {
        this.getOut(world.colliders(this.car.x, this.car.z, 6));
        return false;
      }
      this.lead.x = target.vx;
      this.lead.z = target.vz;
      const direct = !this.leaving && this.sees && distance < 45;
      this.driver.update(dt, this.car, goal, this.lead, direct, world.graph, world.traffic);
      if (direct && !target.vehicle) this.driver.control.throttle = Math.min(this.driver.control.throttle, this.car.speed > Math.max(4, distance - 4) ? -1 : 1);
      this.body.position.set(this.car.x, this.car.y, this.car.z);
      return false;
    }
    const boarding = this.state === 'boarding' || (!this.carDisabled && (fleeing || this.leaving));
    this.state = boarding ? 'boarding' : 'onFoot';
    const aim = boarding ? this.door() : goal;
    const { position } = this.body;
    this.wish.set(aim.x - position.x, aim.z - position.z);
    const far = this.wish.length();
    if (far > 0.05) this.wish.divideScalar(far);
    this.sidestep = Math.max(0, this.sidestep - dt);
    if (this.sidestep > 0) this.wish.set(-this.wish.y, this.wish.x);
    const colliders = world.colliders(position.x, position.z, 4);
    if (!boarding) colliders.push(...this.car.colliders);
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
    return !this.leaving && target.live && !target.vehicle && Math.hypot(target.x - position.x, target.z - position.z) < TASE_REACH;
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
