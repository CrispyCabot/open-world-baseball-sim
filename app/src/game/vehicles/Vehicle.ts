import { type CarLook, DEFAULT_CAR_LOOK, type DentRecord, MAX_SAVED_DENTS } from '@owbs/shared';
import * as THREE from 'three';
import type { BodyPart } from './BodyPart.js';
import { sportWheels } from './carStyle.js';
import { crumple } from './crumple.js';
import { wear } from './damage.js';
import type { Drive } from './Drive.js';
import {
  bodyGeometry,
  brakeGeometry,
  CHAR_COLOR,
  charredMaterial,
  isBodyMaterial,
  type Layer,
  layerMeshes,
  staticGeometry,
  trailerStaticGeometry,
  vehicleMaterials,
  wheelGeometry,
  wheelSpots,
} from './model.js';
import type { Rect } from './Rect.js';
import { distanceToRect } from './rectMath.js';
import type { ModelDetail } from './vehicleModels.js';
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
const PARKED_BRAKE = 4.5;
const WRECK_BRAKE = 9;
const SIDE_GRIP = 7.5;
const GRAVITY = 18;
const REST = 0.03;
/** An emptied boost meter has to refill this far before it fires again. */
const BOOST_READY = 0.25;
/** How fast speed above the top speed bleeds away once a boost ends, in m/s^2. */
const OVERSPEED_EASE = 6;
/** A drop deeper than this under the wheels in one step is a ledge the vehicle flies off rather than rolls down. */
const STICK = 0.35;
const AIR_GRAVITY = 12;
/** Landing slower than this, in m/s straight down, is taken by the suspension. */
const LAND_SOFT = 4;
const MAX_PITCH = 0.6;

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

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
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
  /** Extra yaw rate (rad/s) from being hit, on top of what the steering does. */
  spin = 0;
  /** Total yaw rate last step, for working out how fast a corner is moving in a crash. */
  yawRate = 0;
  /** How well the tyres hold the road: 1 is full grip, lower while the handbrake breaks the rear loose. */
  traction = 1;
  damage = 0;
  /** Seconds on fire, or -1. */
  burnTime = -1;
  /** Seconds the fire burns before the tank goes. */
  fuse = 0;
  /** Seconds since it exploded, or -1 while it is still a vehicle. */
  wreckTime = -1;
  /** The biggest change in speed a crash gave it since someone last looked. */
  jolt = 0;
  /** 0 to 1; only vehicles with a boost use it. */
  boostCharge = 1;
  boosting = false;
  /** Eases towards 1 while boosting, for the glow and the camera. */
  boostGlow = 0;
  /** Touched another vehicle since someone last looked. */
  bumped = false;
  /** Moved along a traffic route rather than by physics. */
  cruising = false;
  /** Drawn as part of the merged parked mesh, so it has to be woken before it can move or crumple. */
  baked = false;
  /** The mechanic's paint, kit, wheels and stance; drawn wherever the vehicle is built. */
  look: CarLook = DEFAULT_CAR_LOOK;
  /** Collision bookkeeping, set fresh every pass. */
  stamp = 0;
  order = 0;
  readonly mass: number;
  readonly inertia: number;
  /** Radius round the cab's center that covers the whole rig. */
  readonly reach: number;
  readonly dents: DentRecord[] = [];
  readonly colliders: THREE.Box3[] = [];
  readonly height: number;
  readonly rects: Rect[];
  object: THREE.Group | null = null;
  private readonly cabShape: Rect;
  private readonly trailerShape: Rect | null;
  private readonly cabSlices: Slice[];
  private readonly trailerSlices: Slice[];
  private readonly pull = Math.random() < 0.5 ? -1 : 1;
  private cab: THREE.Group | null = null;
  private trailer: THREE.Group | null = null;
  private readonly spinning: THREE.Object3D[] = [];
  private readonly steering: THREE.Object3D[] = [];
  private readonly wheels: THREE.Object3D[] = [];
  private readonly attached: THREE.Object3D[] = [];
  private readonly paintColors = new Map<THREE.BufferAttribute, Float32Array>();
  private glow: THREE.MeshBasicMaterial | null = null;
  /** The lenses' own glow while the player drives it, or null to share every other vehicle's. */
  private lampLevel: number | null = null;
  private lamps: THREE.MeshStandardMaterial | null = null;
  private boostEmpty = false;
  private scorched = 0;
  /** Whether the model is split finely enough to crumple, which only happens once something dents it; until then an
   * articulated vehicle draws the full model and one with baked-in wheels the lite one. */
  private detailed = false;
  private hop = 0;
  private hopSpeed = 0;
  private sink = 0;
  private tiltX = 0;
  private tiltZ = 0;
  /** Vertical speed in m/s: how fast the wheels climb or fall, kept through the air after a ledge or a jump. */
  lift = 0;
  airborne = false;
  /** How hard the last landing came down past what the suspension takes, in m/s; Crashes reads and clears it. */
  touchdown = 0;
  /** Nose up, in radians, following the slope underneath or the arc through the air. */
  private pitch = 0;
  private readonly hitch = new THREE.Vector2();
  private readonly center = new THREE.Vector2();

  constructor(
    readonly spec: VehicleSpec,
    readonly paint: string,
  ) {
    this.cabSlices = profile(spec.parts, spec.length);
    this.trailerSlices = spec.trailer ? profile(spec.trailer.parts, spec.trailer.length) : [];
    this.height = Math.max(...this.cabSlices.map((slice) => slice.top));
    const trailer = spec.trailer;
    this.mass = spec.mass + (trailer?.mass ?? 0);
    const back = trailer ? -trailer.hitch + trailer.kingpin + trailer.length / 2 : spec.length / 2;
    const rigLength = spec.length / 2 + back;
    this.inertia = (this.mass * (rigLength * rigLength + spec.width * spec.width)) / 12;
    this.reach = Math.max(spec.length / 2, back) + spec.width / 2 + 0.2;
    this.cabShape = { x: 0, z: 0, hx: spec.width / 2, hz: spec.length / 2, heading: 0 };
    this.trailerShape = trailer ? { x: 0, z: 0, hx: trailer.width / 2, hz: trailer.length / 2, heading: 0 } : null;
    this.rects = this.trailerShape ? [this.cabShape, this.trailerShape] : [this.cabShape];
  }

  setPose(x: number, z: number, heading: number, y = 0) {
    this.x = x;
    this.z = z;
    this.y = y;
    this.heading = heading;
    this.trailerHeading = heading;
    this.airborne = false;
    this.lift = 0;
    this.pitch = 0;
    this.refresh();
  }

  get cabRect(): Rect {
    return this.cabShape;
  }

  get trailerRect(): Rect | null {
    return this.trailerShape;
  }

  get burning(): boolean {
    return this.burnTime >= 0 && this.wreckTime < 0;
  }

  get wrecked(): boolean {
    return this.wreckTime >= 0;
  }

  /** Whether the model has wheels that spin and steer, which a vehicle needs to drive. */
  get articulated(): boolean {
    return this.wheels.length > 0;
  }

  get moving(): boolean {
    return this.airborne || Math.abs(this.speed) > REST || Math.abs(this.slip) > REST || Math.abs(this.spin) > REST;
  }

  /** Points along the center line of every part of the rig, for traffic to stop short of. */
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
    const baked = [place(staticGeometry(this.spec, this.paint, this.look, 'lite'), this.x, this.z, this.heading)];
    const trailer = this.trailerRect;
    if (trailer) baked.push(place(trailerStaticGeometry(this.spec, this.paint, 'lite'), trailer.x, trailer.z, this.trailerHeading));
    return baked;
  }

  /** A model that can crumple, with its wheels baked in, or with spinning and steering wheels when articulated. */
  build(articulated: boolean): THREE.Group {
    const object = new THREE.Group();
    const cab = new THREE.Group();
    const { look } = this;
    const detail: ModelDetail = this.detailed ? 'dent' : articulated ? 'full' : 'lite';
    if (articulated) {
      cab.add(...layerMeshes(bodyGeometry(this.spec, this.paint, look, detail), look.finish));
      const sport = sportWheels(this.spec, look);
      const wheel = wheelGeometry(this.spec.wheelRadius, sport, look.rim);
      for (const [x, y, z] of wheelSpots([this.spec.frontAxle, ...this.spec.rearAxles], this.spec.width, this.spec.wheelRadius)) {
        const [mesh] = layerMeshes({ body: wheel });
        if (!mesh) continue;
        const pivot = new THREE.Group();
        pivot.position.set(x, y, z);
        pivot.add(mesh);
        if (sport) pivot.add(...layerMeshes({ body: brakeGeometry(this.spec.wheelRadius, Math.sign(x)) }));
        cab.add(pivot);
        this.spinning.push(mesh);
        this.wheels.push(pivot);
        if (z === this.spec.frontAxle) this.steering.push(pivot);
      }
    } else {
      cab.add(...layerMeshes(staticGeometry(this.spec, this.paint, look, detail), look.finish));
    }
    if (this.attached.length) cab.add(...this.attached);
    object.add(cab);
    this.cab = cab;
    cab.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || child.material !== vehicleMaterials.glow) return;
      this.glow ??= vehicleMaterials.glow.clone();
      child.material = this.glow;
    });
    this.applyLamps();
    if (this.spec.trailer) {
      const trailer = new THREE.Group();
      trailer.add(...layerMeshes(trailerStaticGeometry(this.spec, this.paint, detail)));
      object.add(trailer);
      this.trailer = trailer;
    }
    this.object = object;
    this.refresh();
    return object;
  }

  /** Mounts an extra piece on the cab, in vehicle space, such as a police light bar; it stays through rebuilds. */
  attach(piece: THREE.Object3D) {
    this.attached.push(piece);
    this.cab?.add(piece);
  }

  /** Throws the model away; attached pieces belong to whoever attached them and are only taken off. */
  dispose() {
    for (const piece of this.attached) piece.removeFromParent();
    this.object?.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    this.object?.removeFromParent();
    this.object = null;
    this.cab = null;
    this.trailer = null;
    this.spinning.length = 0;
    this.steering.length = 0;
    this.wheels.length = 0;
    this.paintColors.clear();
    this.glow?.dispose();
    this.glow = null;
    this.lamps?.dispose();
    this.lamps = null;
  }

  /** Gives the headlight lenses their own emissive level, or hands them back to the shared dusk-following one with null. */
  setLamps(level: number | null) {
    if (level === this.lampLevel) return;
    this.lampLevel = level;
    if (this.lamps && level !== null) this.lamps.emissiveIntensity = level;
    else this.applyLamps();
  }

  private applyLamps() {
    const level = this.lampLevel;
    if (level !== null && !this.lamps) this.lamps = vehicleMaterials.headlight.clone();
    const own = this.lamps;
    if (!own) return;
    const [from, to] = level === null ? [own, vehicleMaterials.headlight] : [vehicleMaterials.headlight, own];
    this.cab?.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material === from) child.material = to;
    });
    if (level !== null) {
      own.emissiveIntensity = level;
      return;
    }
    own.dispose();
    this.lamps = null;
  }

  /** The direction the body is actually travelling, between where it points and where it slides. */
  get travelHeading(): number {
    return this.heading + Math.atan2(this.slip, Math.max(2, Math.abs(this.speed)));
  }

  stop() {
    this.speed = 0;
    this.steer = 0;
    this.slip = 0;
    this.spin = 0;
    this.yawRate = 0;
    this.traction = 1;
    this.boosting = false;
  }

  drive(dt: number, control: Drive, world: VehicleWorld) {
    if (this.airborne) {
      this.boosting = false;
      this.easeGlow(dt);
      this.fly(dt, world);
      return;
    }
    const { spec } = this;
    const tuning = spec.tuning;
    const assist = tuning?.stability ?? 0;
    const brake = tuning?.brake ?? BRAKE;
    const worn = this.burning ? 1 : wear(this.damage);
    const boosted = this.updateBoost(dt, control);
    const maxSpeed = (boosted?.maxSpeed ?? spec.maxSpeed) * (1 - 0.45 * worn);
    const acceleration = (boosted?.acceleration ?? spec.acceleration) * (1 - 0.4 * worn);
    const drifting = control.handbrake && Math.abs(this.speed) > DRIFT_SPEED;

    if (control.handbrake && !drifting) this.speed = approach(this.speed, 0, brake * 1.2 * dt);
    else {
      if (control.throttle > 0.05) {
        const pushed = Math.max(this.speed, Math.min(maxSpeed, this.speed + acceleration * control.throttle * dt));
        this.speed = this.speed < -0.3 ? approach(this.speed, 0, brake * dt) : pushed;
      } else if (control.throttle < -0.05) {
        this.speed = this.speed > 0.3 ? approach(this.speed, 0, brake * dt) : this.speed + acceleration * 0.6 * control.throttle * dt;
      } else this.speed = approach(this.speed, 0, COAST * dt);
      if (drifting) this.speed = approach(this.speed, 0, HANDBRAKE_DRAG * dt);
    }
    if (this.speed > maxSpeed) this.speed = approach(this.speed, maxSpeed, (tuning ? OVERSPEED_EASE : BRAKE) * dt);
    this.speed = Math.max(this.speed, -REVERSE_SPEED);
    this.speed -= this.speed * Math.abs(this.speed) * 0.0009 * dt;

    const looseness = THREE.MathUtils.clamp((14 - spec.length) / 9, 0.3, 1) * (1 - 0.3 * assist);
    const powerSlide = assist < 0.5 && control.throttle > 0.5 && Math.abs(control.steer) > 0.5;
    if (drifting) this.traction = approach(this.traction, 1 - 0.85 * looseness, 6 * dt);
    else this.traction = approach(this.traction, 1, (powerSlide ? 0.7 : 2) * (1 + 2 * assist) * dt);
    const loose = 1 - this.traction;

    const grip = 1 / (1 + Math.abs(this.speed) / 14);
    const steer = THREE.MathUtils.clamp(control.steer + this.pull * worn * 0.22, -1, 1);
    this.steer = approach(this.steer, -steer * spec.maxSteer * (1 - 0.3 * worn) * grip, ((tuning?.steerRate ?? 3) + 3 * loose) * dt);

    const rear = spec.rearAxles.reduce((sum, axle) => sum + axle, 0) / spec.rearAxles.length;
    const wheelbase = spec.frontAxle - rear;
    const turnCap = tuning ? tuning.cornering / Math.max(1, Math.abs(this.speed)) : Infinity;
    const bicycle = THREE.MathUtils.clamp((this.speed * Math.tan(this.steer)) / wheelbase, -turnCap, turnCap);
    let yaw = bicycle * (1 + 0.9 * loose);
    if (loose > 0.01) yaw = THREE.MathUtils.clamp(yaw, -Math.max(Math.abs(bicycle), DRIFT_YAW), Math.max(Math.abs(bicycle), DRIFT_YAW));
    const turn = (yaw + this.spin) * dt;
    this.yawRate = yaw + this.spin;

    this.storeHitch();
    const pivot = THREE.MathUtils.lerp(rear, spec.frontAxle, 0.7 * loose);
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const px = this.x + fx * pivot + (fx * this.speed + fz * this.slip) * dt;
    const pz = this.z + fz * pivot + (fz * this.speed - fx * this.slip) * dt;
    this.heading += turn;
    this.x = px - Math.sin(this.heading) * pivot;
    this.z = pz - Math.cos(this.heading) * pivot;

    this.keepMomentum(yaw * dt * loose + this.spin * dt);
    this.slip *= Math.exp(-THREE.MathUtils.lerp(1.2, 14, this.traction) * (1 + assist) * dt);
    if (Math.abs(this.slip) < 0.02) this.slip = 0;
    this.spin *= Math.exp(-(1.5 + 3 * this.traction) * (1 + assist) * dt);

    this.followTrailer();
    this.settle(dt, world);
    for (const wheel of this.spinning) wheel.rotation.x += (this.speed * dt) / spec.wheelRadius;
    for (const pivot of this.steering) pivot.rotation.y = this.steer;
    this.refresh();
  }

  /** Rolls and slides with nobody at the wheel, braked as if parked, until the tyres scrub it to a stop. */
  coast(dt: number, world: VehicleWorld) {
    this.boosting = false;
    this.easeGlow(dt);
    if (this.airborne) {
      this.fly(dt, world);
      return;
    }
    if (!this.moving) {
      this.speed = 0;
      this.slip = 0;
      this.spin = 0;
      this.yawRate = 0;
      return;
    }
    const brake = this.wrecked ? WRECK_BRAKE : PARKED_BRAKE;
    this.speed = approach(this.speed, 0, brake * dt);
    this.slip = approach(this.slip, 0, SIDE_GRIP * dt);
    const lever = this.inertia / this.mass / (this.reach * 0.5);
    this.spin = approach(this.spin, 0, ((SIDE_GRIP * 0.8) / lever) * dt);
    this.yawRate = this.spin;

    this.storeHitch();
    const turn = this.spin * dt;
    this.heading += turn;
    this.keepMomentum(turn);
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    this.x += (fx * this.speed + fz * this.slip) * dt;
    this.z += (fz * this.speed - fx * this.slip) * dt;
    this.followTrailer();
    this.settle(dt, world);
    for (const wheel of this.spinning) wheel.rotation.x += (this.speed * dt) / this.spec.wheelRadius;
    this.refresh();
  }

  /** Through the air nobody steers or brakes: the body keeps its speed and spin and falls until it lands. */
  private fly(dt: number, world: VehicleWorld) {
    this.storeHitch();
    const turn = this.spin * dt;
    this.heading += turn;
    this.keepMomentum(turn);
    this.yawRate = this.spin;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    this.x += (fx * this.speed + fz * this.slip) * dt;
    this.z += (fz * this.speed - fx * this.slip) * dt;
    this.speed -= this.speed * Math.abs(this.speed) * 0.0009 * dt;
    this.followTrailer();
    this.settle(dt, world);
    for (const wheel of this.spinning) wheel.rotation.x += (this.speed * dt) / this.spec.wheelRadius;
    this.refresh();
  }

  /**
   * Follows the ground up and down slopes and curbs, takes off when it drops away by more than STICK and comes back
   * down under gravity, scrubbing speed and keeping how hard it landed in touchdown.
   */
  private settle(dt: number, world: VehicleWorld) {
    const ground = world.ground(this.x, this.z, this.y);
    const before = this.y;
    if (this.airborne) {
      this.lift -= AIR_GRAVITY * dt;
      this.y += this.lift * dt;
      const pitch = Math.atan2(this.lift, Math.max(4, Math.abs(this.speed))) * Math.sign(this.speed || 1);
      this.pitch = approach(this.pitch, THREE.MathUtils.clamp(pitch, -MAX_PITCH, MAX_PITCH), 0.8 * dt);
      if (this.y > ground) return;
      const hit = -this.lift;
      this.y = ground;
      this.airborne = false;
      this.lift = 0;
      if (hit > LAND_SOFT) {
        this.touchdown = Math.max(this.touchdown, hit - LAND_SOFT);
        this.speed *= Math.max(0.45, 1 - 0.035 * (hit - LAND_SOFT));
        this.slip *= 0.6;
      }
      return;
    }
    if (ground < this.y - STICK) {
      this.airborne = true;
      this.lift = Math.min(this.lift, Math.abs(this.speed) * 0.5);
      return;
    }
    this.y = approach(this.y, ground, (2.5 + 0.6 * Math.abs(this.speed)) * dt);
    this.lift = dt > 0 ? THREE.MathUtils.clamp((this.y - before) / dt, -Math.abs(this.speed), Math.abs(this.speed) * 0.5) : 0;
    const along = this.speed * dt;
    const grade = Math.abs(along) > 1e-3 ? THREE.MathUtils.clamp((this.y - before) / along, -0.3, 0.3) : 0;
    this.pitch = approach(this.pitch, Math.atan(grade), 2.5 * dt);
  }

  /** Velocity of a point offset (rx, rz) from the cab's center. */
  velocityAt(rx: number, rz: number, out: THREE.Vector2): THREE.Vector2 {
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    return out.set(fx * this.speed + fz * this.slip + this.yawRate * rz, fz * this.speed - fx * this.slip - this.yawRate * rx);
  }

  applyImpulse(px: number, pz: number, rx: number, rz: number) {
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const vx = px / this.mass;
    const vz = pz / this.mass;
    this.speed += vx * fx + vz * fz;
    this.slip += vx * fz - vz * fx;
    const turn = (px * rz - pz * rx) / this.inertia;
    this.spin += turn;
    this.yawRate += turn;
  }

  /** Moves a scripted rig to a new pose, letting its trailer swing round behind as if it had been driven there. */
  moveTo(x: number, z: number, heading: number) {
    this.storeHitch();
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.followTrailer();
    this.refresh();
  }

  /** Back to new: no damage, dents or scorching, with a fresh model in place of the crumpled one. */
  repair() {
    const parent = this.object?.parent ?? null;
    const articulated = this.wheels.length > 0;
    this.dispose();
    this.damage = 0;
    this.burnTime = -1;
    this.fuse = 0;
    this.dents.length = 0;
    this.scorched = 0;
    this.detailed = false;
    this.wreckTime = -1;
    this.sink = this.tiltX = this.tiltZ = this.hop = this.hopSpeed = 0;
    if (parent) parent.add(this.build(articulated));
    this.refresh();
  }

  /** Rebuilds the model in a new look, keeping its dents and scorching. */
  restyle(look: CarLook) {
    this.look = look;
    const parent = this.object?.parent ?? null;
    if (parent) this.rebuild(parent, this.wheels.length > 0);
  }

  /** Swaps a model with baked-in wheels for one whose wheels turn, keeping its dents and scorching. */
  articulate() {
    const parent = this.object?.parent ?? null;
    if (parent && !this.articulated) this.rebuild(parent, true);
  }

  private rebuild(parent: THREE.Object3D, articulated: boolean) {
    const dents = this.dents.splice(0);
    const scorched = this.scorched;
    this.dispose();
    parent.add(this.build(articulated));
    for (const dent of dents) if (this.applyDent(dent)) this.dents.push(dent);
    this.scorched = 0;
    if (scorched > 0) this.scorch(scorched);
    if (this.wrecked) this.charLenses();
  }

  /** Rebuilds the model split finely enough to crumple, the first time anything dents it. */
  private refine() {
    const parent = this.object?.parent;
    if (this.detailed || !parent) return;
    this.detailed = true;
    this.rebuild(parent, this.articulated);
  }

  shift(dx: number, dz: number) {
    this.x += dx;
    this.z += dz;
    this.refresh();
  }

  /** Crumples whichever of the cab or trailer is nearest the world point, pushing in along (dx, dz). */
  dent(x: number, z: number, y: number, dx: number, dz: number, depth: number, radius: number) {
    const trailer = this.trailerShape;
    const onTrailer = !!trailer && distanceToRect(trailer, x, z) < distanceToRect(this.cabShape, x, z);
    const rect = onTrailer && trailer ? trailer : this.cabShape;
    const c = Math.cos(rect.heading);
    const s = Math.sin(rect.heading);
    const ox = x - rect.x;
    const oz = z - rect.z;
    const dent: DentRecord = {
      trailer: onTrailer,
      x: ox * c - oz * s,
      y,
      z: ox * s + oz * c,
      dx: dx * c - dz * s,
      dz: dx * s + dz * c,
      depth,
      radius,
    };
    if (this.applyDent(dent) && this.dents.length < MAX_SAVED_DENTS) this.dents.push(dent);
  }

  /** Darkens the paint towards charcoal, 0 untouched to 1 burnt out. */
  scorch(amount: number) {
    if (amount < this.scorched + 0.04 && amount < 1) return;
    this.scorched = amount;
    for (const group of [this.cab, this.trailer]) {
      group?.traverse((child) => {
        if (!(child instanceof THREE.Mesh) || !isBodyMaterial(child.material)) return;
        const color = child.geometry.getAttribute('color');
        if (!(color instanceof THREE.BufferAttribute)) return;
        const array = color.array as Float32Array;
        let original = this.paintColors.get(color);
        if (!original) {
          original = array.slice();
          this.paintColors.set(color, original);
        }
        for (let i = 0; i < array.length; i += 3) {
          array[i] = THREE.MathUtils.lerp(original[i] ?? 0, CHAR_COLOR.r, amount);
          array[i + 1] = THREE.MathUtils.lerp(original[i + 1] ?? 0, CHAR_COLOR.g, amount);
          array[i + 2] = THREE.MathUtils.lerp(original[i + 2] ?? 0, CHAR_COLOR.b, amount);
        }
        color.needsUpdate = true;
      });
    }
  }

  /** Turns it into a burnt-out hulk: charred, sitting on flat tyres, glass and lights gone dark. */
  wreck(blown: boolean) {
    this.wreckTime = 0;
    this.cruising = false;
    this.scorch(1);
    this.charLenses();
    this.sink = 0.16;
    this.tiltX = (Math.random() - 0.5) * 0.06;
    this.tiltZ = (Math.random() - 0.5) * 0.08;
    if (blown) this.hopSpeed = 4 + 4000 / this.mass;
    this.refresh();
  }

  private charLenses() {
    for (const group of [this.cab, this.trailer]) {
      group?.traverse((child) => {
        if (child instanceof THREE.Mesh && !isBodyMaterial(child.material)) child.material = charredMaterial;
      });
    }
  }

  /** Puts back what a save remembers: the damage, every dent and, if it blew up, the hulk. */
  restoreDamage(damage: number, wrecked: boolean, dents: readonly DentRecord[]) {
    this.damage = damage;
    for (const dent of dents) {
      if (this.applyDent(dent) && this.dents.length < MAX_SAVED_DENTS) this.dents.push(dent);
    }
    if (wrecked) {
      this.wreck(false);
      this.wreckTime = Infinity;
    }
  }

  /** The hop and fall of a hulk thrown up by its own explosion. */
  animate(dt: number) {
    if (this.hop <= 0 && this.hopSpeed <= 0) return;
    this.hopSpeed -= GRAVITY * dt;
    this.hop += this.hopSpeed * dt;
    if (this.hop <= 0) {
      this.hop = 0;
      this.hopSpeed = this.hopSpeed < -3 ? -this.hopSpeed * 0.25 : 0;
    }
    this.refresh();
  }

  private applyDent(dent: DentRecord): boolean {
    this.refine();
    const group = dent.trailer ? this.trailer : this.cab;
    if (!group) return false;
    const width = dent.trailer ? (this.spec.trailer?.width ?? this.spec.width) : this.spec.width;
    const length = dent.trailer ? (this.spec.trailer?.length ?? this.spec.length) : this.spec.length;
    const limit = 0.35 * (Math.abs(dent.dx) * (width / 2) + Math.abs(dent.dz) * (length / 2));
    let moved = false;
    for (const child of group.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      moved = crumple(child.geometry, dent.x, dent.y, dent.z, dent.dx, dent.dz, dent.depth, dent.radius, limit) || moved;
    }
    if (!dent.trailer) {
      for (const wheel of this.wheels) {
        const reach = Math.hypot(wheel.position.x - dent.x, wheel.position.z - dent.z);
        if (reach < dent.radius) wheel.rotation.z += (Math.random() - 0.5) * dent.depth * 0.6 * (1 - reach / dent.radius);
      }
    }
    return moved;
  }

  /** Drains or refills the meter and says what the boost gives this step, or null when it is off. */
  private updateBoost(dt: number, control: Drive) {
    const boost = this.spec.tuning?.boost;
    if (!boost) return null;
    if (this.boostCharge >= BOOST_READY) this.boostEmpty = false;
    this.boosting = control.boost && control.throttle > 0.05 && this.speed > -0.3 && !this.boostEmpty && !this.burning;
    if (this.boosting) {
      this.boostCharge = Math.max(0, this.boostCharge - dt / boost.seconds);
      if (this.boostCharge === 0) this.boostEmpty = true;
    } else this.boostCharge = Math.min(1, this.boostCharge + dt / boost.recharge);
    this.easeGlow(dt);
    return this.boosting ? boost : null;
  }

  private easeGlow(dt: number) {
    this.boostGlow = approach(this.boostGlow, this.boosting ? 1 : 0, (this.boosting ? 5 : 2.5) * dt);
    this.glow?.color.setScalar(1 + 1.6 * this.boostGlow);
  }

  private storeHitch() {
    const trailer = this.spec.trailer;
    if (trailer) this.hitch.set(this.x + Math.sin(this.heading) * trailer.hitch, this.z + Math.cos(this.heading) * trailer.hitch);
  }

  /** The trailer's axles roll towards wherever the hitch has gone, as a real one does. */
  private followTrailer() {
    const trailer = this.spec.trailer;
    if (!trailer) return;
    const pull = trailer.kingpin - trailer.axles.reduce((sum, axle) => sum + axle, 0) / trailer.axles.length;
    const ax = this.hitch.x - Math.sin(this.trailerHeading) * pull;
    const az = this.hitch.y - Math.cos(this.trailerHeading) * pull;
    const hx = this.x + Math.sin(this.heading) * trailer.hitch;
    const hz = this.z + Math.cos(this.heading) * trailer.hitch;
    if (Math.hypot(hx - ax, hz - az) > 1e-6) this.trailerHeading = Math.atan2(hx - ax, hz - az);
    const bend = wrapAngle(this.heading - this.trailerHeading);
    if (Math.abs(bend) > MAX_JACKKNIFE) this.trailerHeading = this.heading - Math.sign(bend) * MAX_JACKKNIFE;
  }

  /** After the body turns by `turn`, rotates speed and slip back so its velocity in the world stays put. */
  private keepMomentum(turn: number) {
    if (turn === 0) return;
    const forward = this.speed;
    this.speed = forward * Math.cos(turn) + this.slip * Math.sin(turn);
    this.slip = -forward * Math.sin(turn) + this.slip * Math.cos(turn);
  }

  private trailerCenter(): THREE.Vector2 {
    const trailer = this.spec.trailer;
    if (!trailer) return this.center.set(this.x, this.z);
    const hx = this.x + Math.sin(this.heading) * trailer.hitch;
    const hz = this.z + Math.cos(this.heading) * trailer.hitch;
    return this.center.set(hx - Math.sin(this.trailerHeading) * trailer.kingpin, hz - Math.cos(this.trailerHeading) * trailer.kingpin);
  }

  private refresh() {
    const lift = this.hop - this.sink;
    if (this.cab) {
      this.cab.position.set(this.x, this.y + lift, this.z);
      this.cab.rotation.set(this.tiltX - this.pitch, this.heading, this.tiltZ, 'YXZ');
    }
    const cab = this.cabShape;
    cab.x = this.x;
    cab.z = this.z;
    cab.heading = this.heading;
    let used = this.addSlices(this.cabSlices, this.x, this.z, this.heading, this.spec.width, 0);
    const trailer = this.trailerShape;
    if (trailer && this.spec.trailer) {
      const center = this.trailerCenter();
      trailer.x = center.x;
      trailer.z = center.y;
      trailer.heading = this.trailerHeading;
      if (this.trailer) {
        this.trailer.position.set(center.x, this.y + lift, center.y);
        this.trailer.rotation.set(-this.tiltX - this.pitch, this.trailerHeading, -this.tiltZ, 'YXZ');
      }
      used = this.addSlices(this.trailerSlices, center.x, center.y, this.trailerHeading, this.spec.trailer.width, used);
    }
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
      box.max.set(cx + ex, this.y + slice.top - this.sink, cz + ez);
      this.colliders[index++] = box;
    }
    return index;
  }
}
