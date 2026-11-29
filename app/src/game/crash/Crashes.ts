import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { ColliderGrid } from '../ColliderGrid.js';
import { dentDepth, dentRadius, FIRE_AT, HARMLESS_DV, HEAVY_SMOKE_AT, impactDamage, MAX_DAMAGE, SMOKE_AT } from '../vehicles/damage.js';
import type { Drive } from '../vehicles/Drive.js';
import type { Vehicle } from '../vehicles/Vehicle.js';
import { VehicleGrid } from '../vehicles/VehicleGrid.js';
import type { VehicleSpec } from '../vehicles/VehicleSpec.js';
import type { VehicleWorld } from '../vehicles/VehicleWorld.js';
import { Collisions } from './Collisions.js';
import { Effects, LOOKS } from './Effects.js';
import type { ParticleLook } from './ParticleLook.js';
import { playImpacts } from './impactSounds.js';
import type { Pilot } from './Pilot.js';

/** Furthest anything may move in one substep, so a fast car cannot pass through a thin post. */
const MAX_STEP = 0.3;
const MAX_SUBSTEPS = 8;
const DENT_DV = 1.8;
/** Seconds a hulk burns after it blows. */
export const HULK_FIRE = 16;
const HULK_SMOKE = 55;
const BLAST_RADIUS = 11;
const AFTERBURN_RATE = 110;
const AFTERBURN_PUSH = 5;

function emitCount(rate: number, dt: number): number {
  return Math.floor(rate * dt + Math.random());
}

const engines = new Map<VehicleSpec, [number, number]>();

/** Where smoke first comes from: [z, y] in vehicle space, over the engine. */
function engine(spec: VehicleSpec): [number, number] {
  const known = engines.get(spec);
  if (known) return known;
  const rear = spec.kind === 'bus' || spec.kind === 'superCar';
  const z = rear ? -spec.length / 2 + 1.3 : spec.length / 2 - Math.min(1, spec.length * 0.2);
  const tops = spec.parts.filter((part) => part.finish !== 'glass' && part.z[0] <= z && part.z[1] >= z).map((part) => part.y[1]);
  const spot: [number, number] = [z, Math.max(0.6, ...tops)];
  engines.set(spec, spot);
  return spot;
}

/** Moves every vehicle that is driven, rolling or sliding, settles their crashes and runs smoke, fire and explosions. */
export class Crashes {
  readonly group: THREE.Group;
  /** Camera shake in metres; decays by itself. */
  shake = 0;
  onExplosion: (vehicle: Vehicle, x: number, z: number, radius: number) => void = () => {};
  private readonly collisions: Collisions;
  private readonly effects = new Effects();
  private readonly movers: Vehicle[] = [];
  private readonly grid = new VehicleGrid(16);
  private readonly spot = new THREE.Vector3();
  private readonly flow = new THREE.Vector2();

  constructor(
    grid: ColliderGrid,
    private readonly wake: (vehicle: Vehicle) => void,
  ) {
    this.collisions = new Collisions(grid, wake);
    this.group = this.effects.group;
  }

  resize(height: number, fov: number) {
    this.effects.resize(height, fov);
  }

  setDarkness(darkness: number) {
    this.effects.setDarkness(darkness);
  }

  /** pilots are the vehicles bots drive, each with the controls it chose this frame. */
  simulate(dt: number, driven: Vehicle | null, control: Drive | null, everyone: readonly Vehicle[], world: VehicleWorld, pilots: readonly Pilot[] = []) {
    const { movers, collisions } = this;
    collisions.begin();
    movers.length = 0;
    this.grid.clear();
    let fastest = 0;
    const piloted = (vehicle: Vehicle) => pilots.find((pilot) => pilot.vehicle === vehicle) ?? null;
    for (const vehicle of everyone) {
      vehicle.bumped = false;
      this.grid.add(vehicle);
      if (vehicle !== driven && !vehicle.cruising && !vehicle.moving && !piloted(vehicle)) continue;
      movers.push(vehicle);
      fastest = Math.max(fastest, Math.abs(vehicle.speed) + Math.abs(vehicle.slip) + Math.abs(vehicle.spin) * vehicle.reach);
    }
    if (driven) fastest += Math.max(driven.spec.acceleration, driven.spec.tuning?.boost.acceleration ?? 0) * dt;
    for (const pilot of pilots) fastest = Math.max(fastest, Math.abs(pilot.vehicle.speed) + pilot.vehicle.spec.acceleration * dt);
    const steps = THREE.MathUtils.clamp(Math.ceil((fastest * dt) / MAX_STEP), 1, MAX_SUBSTEPS);
    const h = dt / steps;
    const pad = 2 * fastest * dt + 1;
    let seen = 0;
    for (let step = 0; step < steps; step++) {
      for (const vehicle of movers) {
        const pilot = vehicle === driven ? null : piloted(vehicle);
        if (vehicle === driven && control && !vehicle.wrecked) vehicle.drive(h, control, world);
        else if (pilot && !vehicle.wrecked) vehicle.drive(h, pilot.control, world);
        else if (!vehicle.cruising) vehicle.coast(h, world);
      }
      collisions.resolve(movers, this.grid, pad);
      for (const vehicle of movers) {
        if (vehicle.touchdown <= 0) continue;
        collisions.land(vehicle, vehicle.touchdown);
        vehicle.touchdown = 0;
      }
      for (; seen < collisions.count; seen++) {
        const hit = collisions.impacts[seen]?.vehicle;
        if (hit && !movers.includes(hit)) movers.push(hit);
      }
    }
    this.react(driven);
  }

  update(dt: number, everyone: readonly Vehicle[], camera: THREE.Camera, fog: THREE.Fog) {
    for (const vehicle of everyone) {
      if (vehicle.boosting) this.afterburn(vehicle, dt);
      if (vehicle.wrecked) {
        vehicle.wreckTime += dt;
        vehicle.animate(dt);
        this.smoulderHulk(vehicle, dt);
      } else if (vehicle.burning) {
        vehicle.burnTime += dt;
        this.burn(vehicle, dt);
        if (vehicle.burnTime >= vehicle.fuse) this.explode(vehicle, everyone);
      } else if (vehicle.damage >= FIRE_AT) {
        vehicle.burnTime = 0;
        vehicle.fuse = 7 + Math.random() * 4;
      } else if (vehicle.damage >= SMOKE_AT) this.smoke(vehicle, dt);
    }
    this.effects.update(dt, camera, fog);
    this.shake *= Math.exp(-6 * dt);
  }

  private react(driven: Vehicle | null) {
    const { effects } = this;
    for (let n = 0; n < this.collisions.count; n++) {
      const impact = this.collisions.impacts[n];
      if (!impact) continue;
      const { vehicle, dv, x, z } = impact;
      if (!vehicle.wrecked && dv > HARMLESS_DV) {
        vehicle.damage = Math.min(MAX_DAMAGE, vehicle.damage + impactDamage(dv, vehicle.mass) / (vehicle.spec.toughness ?? 1));
        if (vehicle.burning) vehicle.fuse -= dv * 0.25;
      }
      if (dv > DENT_DV) vehicle.dent(x, z, impact.y, impact.dx, impact.dz, dentDepth(dv, vehicle.mass), dentRadius(dv));
      const y = vehicle.y + impact.y;
      if (dv > 3) effects.sparks(x, y, z, -impact.dx, -impact.dz, Math.min(24, Math.round(dv * 1.2)), 2 + dv * 0.3);
      else if (impact.scrape > 4 && Math.random() < 0.6) effects.sparks(x, y, z, -impact.dx, -impact.dz, 2, impact.scrape * 0.4);
      if (dv > 7) effects.bits(x, y, z, -impact.dx, -impact.dz, Math.min(8, Math.floor(dv / 3)), vehicle.paint);
      if (dv > 5) effects.puff(LOOKS.dust, x, vehicle.y + 0.4, z, -impact.dx * 2, 0.5, -impact.dz * 2);
      if (vehicle === driven) this.shake = Math.min(0.8, this.shake + dv * 0.02);
    }
    playImpacts(this.collisions.impacts, this.collisions.count);
  }

  /** Writes the world position of a point in the vehicle's own space into this.spot. */
  private toWorld(vehicle: Vehicle, x: number, y: number, z: number): THREE.Vector3 {
    const c = Math.cos(vehicle.heading);
    const s = Math.sin(vehicle.heading);
    return this.spot.set(vehicle.x + x * c + z * s, vehicle.y + y, vehicle.z - x * s + z * c);
  }

  private smoke(vehicle: Vehicle, dt: number) {
    const heavy = vehicle.damage >= HEAVY_SMOKE_AT;
    const [ez, ey] = engine(vehicle.spec);
    const look = heavy ? LOOKS.darkSmoke : LOOKS.greySmoke;
    for (let n = emitCount(heavy ? 16 : 7, dt); n > 0; n--) {
      const at = this.toWorld(vehicle, (Math.random() - 0.5) * vehicle.spec.width * 0.5, ey, ez + (Math.random() - 0.5) * 0.6);
      this.effects.puff(look, at.x, at.y, at.z, (Math.random() - 0.5) * 0.4, 1 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4);
    }
  }

  /** Short blue-to-orange flames out of both exhaust tips, strung back along the last frame's path so they never gap. */
  private afterburn(vehicle: Vehicle, dt: number) {
    const boost = vehicle.spec.tuning?.boost;
    if (!boost) return;
    const [ex, ey, ez] = boost.exhaust;
    const velocity = vehicle.velocityAt(0, 0, this.flow);
    const fx = Math.sin(vehicle.heading);
    const fz = Math.cos(vehicle.heading);
    for (const side of [-1, 1]) {
      for (let n = emitCount(AFTERBURN_RATE, dt); n > 0; n--) {
        const back = Math.random() * dt;
        const at = this.toWorld(vehicle, side * ex, ey, ez);
        this.effects.puff(
          LOOKS.boost,
          at.x - velocity.x * back,
          at.y,
          at.z - velocity.y * back,
          velocity.x * 0.85 - fx * AFTERBURN_PUSH + (Math.random() - 0.5) * 0.6,
          (Math.random() - 0.5) * 0.4,
          velocity.y * 0.85 - fz * AFTERBURN_PUSH + (Math.random() - 0.5) * 0.6,
        );
      }
    }
  }

  /** Flames that start over the engine and spread along the body until the fuse runs out. */
  private burn(vehicle: Vehicle, dt: number) {
    const { spec } = vehicle;
    const progress = Math.min(1, vehicle.burnTime / vehicle.fuse);
    vehicle.scorch(0.1 + 0.7 * progress);
    const [ez, ey] = engine(spec);
    const toward = ez > 0 ? -1 : 1;
    const span = (0.25 + 0.75 * progress) * spec.length;
    const scale = (0.8 + 0.6 * progress) * Math.sqrt(spec.width / 1.85);
    this.flames(vehicle, dt, (30 + 50 * progress) * Math.sqrt(spec.length / 4.6), ez, toward * span, ey, scale);
    this.rise(vehicle, LOOKS.blackSmoke, 10 + 12 * progress, dt, ez + (toward * span) / 2, ey + 0.6, 1);
    this.rise(vehicle, LOOKS.ember, 5, dt, ez, ey, 1);
    const center = this.toWorld(vehicle, 0, ey, ez + (toward * span) / 2);
    this.effects.fireLight(center.x, center.y, center.z, 0.6 + 0.6 * progress);
  }

  /** A hulk burns over its whole length for a while after it blows, then smokes out. */
  private smoulderHulk(vehicle: Vehicle, dt: number) {
    const age = vehicle.wreckTime;
    if (age > HULK_SMOKE) return;
    const { spec } = vehicle;
    const top = Math.min(vehicle.height, 2.2) * 0.6;
    if (age < HULK_FIRE) {
      const left = 1 - age / HULK_FIRE;
      this.flames(vehicle, dt, 45 * left * Math.sqrt(spec.length / 4.6), spec.length / 2, -spec.length, top, 0.6 + 0.6 * left);
      const center = this.toWorld(vehicle, 0, top, 0);
      this.effects.fireLight(center.x, center.y, center.z, 1.1 * left);
    }
    this.rise(vehicle, age < HULK_FIRE ? LOOKS.blackSmoke : LOOKS.darkSmoke, 14 * (1 - age / HULK_SMOKE), dt, 0, top + 0.5, 1);
  }

  /** Flames over the stretch of body from z0 to z0 + length, in vehicle space. */
  private flames(vehicle: Vehicle, dt: number, rate: number, z0: number, length: number, y: number, scale: number) {
    const width = vehicle.spec.width;
    for (let n = emitCount(rate, dt); n > 0; n--) {
      const at = this.toWorld(vehicle, (Math.random() - 0.5) * width * 0.8, y * (0.6 + Math.random() * 0.4), z0 + Math.random() * length);
      this.effects.puff(LOOKS.flame, at.x, at.y, at.z, (Math.random() - 0.5) * 0.6, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 0.6, scale);
    }
  }

  private rise(vehicle: Vehicle, look: ParticleLook, rate: number, dt: number, z: number, y: number, scale: number) {
    for (let n = emitCount(rate, dt); n > 0; n--) {
      const at = this.toWorld(vehicle, (Math.random() - 0.5) * vehicle.spec.width * 0.6, y, z + (Math.random() - 0.5) * 1.5);
      this.effects.puff(look, at.x, at.y, at.z, (Math.random() - 0.5) * 0.8 + 0.4, 1.5 + Math.random(), (Math.random() - 0.5) * 0.8, scale);
    }
  }

  private explode(vehicle: Vehicle, everyone: readonly Vehicle[]) {
    vehicle.wreck(true);
    const size = Math.min(1.8, Math.pow(vehicle.mass / 1500, 0.25));
    const { x, z } = vehicle;
    this.effects.explosion(x, vehicle.y + vehicle.height * 0.5, z, size, vehicle.paint, vehicle.y);
    audio.play('vehicles.explosion', { at: vehicle, volume: 0.7 + 0.25 * size, pitch: 1 / Math.sqrt(size) });
    const radius = BLAST_RADIUS * size;
    for (const other of everyone) {
      if (other === vehicle || Math.abs(other.x - x) > radius + other.reach || Math.abs(other.z - z) > radius + other.reach || Math.abs(other.y - vehicle.y) > 2.5) continue;
      const rect = other.cabRect;
      const c = Math.cos(rect.heading);
      const s = Math.sin(rect.heading);
      const lx = THREE.MathUtils.clamp((x - rect.x) * c - (z - rect.z) * s, -rect.hx, rect.hx);
      const lz = THREE.MathUtils.clamp((x - rect.x) * s + (z - rect.z) * c, -rect.hz, rect.hz);
      const px = rect.x + lx * c + lz * s;
      const pz = rect.z - lx * s + lz * c;
      const distance = Math.hypot(px - x, pz - z);
      if (distance >= radius) continue;
      const force = 1 - distance / radius;
      if (other.baked) this.wake(other);
      const length = Math.hypot(other.x - x, other.z - z) || 1;
      const nx = (other.x - x) / length;
      const nz = (other.z - z) / length;
      const dv = Math.min(16, 15 * force * Math.sqrt(1500 / other.mass));
      other.applyImpulse(nx * dv * other.mass, nz * dv * other.mass, px - other.x, pz - other.z);
      other.jolt = Math.max(other.jolt, dv);
      if (!other.wrecked) {
        other.damage = Math.min(MAX_DAMAGE, other.damage + (70 * force * force) / (other.spec.toughness ?? 1));
        if (other.burning) other.fuse -= 4 * force;
      }
      other.dent(px, pz, Math.min(other.height * 0.6, 1.1), nx, nz, 0.35 * force, 1.7);
    }
    this.shake = Math.max(this.shake, 0.3);
    this.onExplosion(vehicle, x, z, radius);
  }
}
