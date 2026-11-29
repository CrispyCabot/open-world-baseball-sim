import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { LoopHandle } from '../audio/LoopHandle.js';
import { HULK_FIRE } from '../crash/Crashes.js';
import type { Drive } from './Drive.js';
import type { Vehicle } from './Vehicle.js';
import type { VehicleSoundFrame } from './VehicleSoundFrame.js';
import type { VehicleKind } from './VehicleSpec.js';

/** The engine loop each kind uses, how far its pitch climbs at the top of a gear, and how many gears it pretends to have. */
const ENGINES: Readonly<Record<VehicleKind, readonly [loop: string, revs: number, gears: number]>> = {
  sedan: ['vehicles.engine.sedan', 2.3, 5],
  dealerCar: ['vehicles.engine.sedan', 2.4, 6],
  suv: ['vehicles.engine.suv', 2.1, 5],
  pickup: ['vehicles.engine.pickup', 2, 5],
  police: ['vehicles.engine.pickup', 2.2, 5],
  boxTruck: ['vehicles.engine.boxTruck', 1.6, 6],
  bus: ['vehicles.engine.bus', 1.5, 4],
  semi: ['vehicles.engine.semi', 1.3, 8],
  semiTrailer: ['vehicles.engine.semi', 1.3, 8],
  towTruck: ['vehicles.engine.boxTruck', 1.7, 6],
  starter: ['vehicles.engine.sedan', 2.6, 4],
  superCar: ['vehicles.engine.superCar', 2.8, 7],
};
const BEEPERS: ReadonlySet<VehicleKind> = new Set(['boxTruck', 'bus', 'semi', 'towTruck']);
const START_AFTER = 0.5;
const ENGINE_AFTER = 1.05;
const REVERSE_TOP = 8;
/** Fraction of the rev range the engine falls back to after an upshift. */
const SHIFT_DROP = 0.4;
const BEEP_EVERY = 1;
const TRAFFIC_REACH = 45;
const FIRE_REACH = 60;
const SIREN_REACH = 170;
const SIRENS = 2;

/** Where each gear starts as a share of top speed; low gears are short, as in a real gearbox. */
function gearStart(gear: number, gears: number): number {
  return (gear / gears) ** 1.3;
}

function sizePitch(vehicle: Vehicle): number {
  return THREE.MathUtils.clamp(Math.sqrt(1500 / vehicle.mass), 0.55, 1.1);
}

/**
 * The sounds of everything with wheels: the driven vehicle's engine, doors, shifts, squeal and boost, one shared bed for
 * nearby traffic, the nearest fire and the sirens of police cars on the chase. Gears exist only here, for the sound.
 */
export class VehicleSounds {
  private car: Vehicle | null = null;
  private started = false;
  private engine: LoopHandle | null = null;
  private engineIn = 0;
  private rpm = 0;
  private gear = 0;
  private load = 0;
  private beepIn = 0;
  private squeal: LoopHandle | null = null;
  private boost: LoopHandle | null = null;
  private traffic: LoopHandle | null = null;
  private fire: LoopHandle | null = null;
  private readonly sirens = new Map<Vehicle, LoopHandle>();
  private readonly bed = { x: 0, z: 0 };

  update(dt: number, frame: VehicleSoundFrame) {
    this.board(frame.driving);
    if (this.car) this.run(dt, this.car, frame.control);
    this.trafficBed(frame);
    this.nearestFire(frame);
    this.wail(frame);
  }

  private board(driving: Vehicle | null) {
    const was = this.car;
    if (driving === was) return;
    this.car = driving;
    if (was) this.leave(was);
    if (driving) this.enter(driving, this.started);
    this.started = true;
  }

  private enter(vehicle: Vehicle, heard: boolean) {
    this.rpm = 0;
    this.gear = 0;
    this.load = 0;
    this.beepIn = 0;
    this.engineIn = heard ? ENGINE_AFTER : 0;
    if (!heard) return;
    const pitch = sizePitch(vehicle);
    audio.play('vehicles.doorOpen', { pitch });
    audio.play('vehicles.doorClose', { pitch, delay: 0.35 });
    audio.play('vehicles.start', { pitch, delay: START_AFTER });
  }

  private leave(vehicle: Vehicle) {
    this.engine?.stop(0.3);
    this.squeal?.stop(0.2);
    this.boost?.stop(0.3);
    this.engine = this.squeal = this.boost = null;
    if (vehicle.wrecked) return;
    const pitch = sizePitch(vehicle);
    audio.play('vehicles.stop', { pitch });
    audio.play('vehicles.doorOpen', { pitch, delay: 0.2 });
    audio.play('vehicles.doorClose', { pitch, delay: 0.65 });
  }

  private run(dt: number, vehicle: Vehicle, control: Drive) {
    const [loop, revs, gears] = ENGINES[vehicle.spec.kind];
    this.engineIn -= dt;
    if (this.engineIn <= 0 && !this.engine && !vehicle.wrecked) this.engine = audio.loop(loop, { volume: 0.55, pitch: 1 });
    this.load += (Math.max(0, control.throttle) - this.load) * Math.min(1, dt * 6);
    const shifted = this.revs(dt, vehicle, control, gears);
    this.engine?.set({ pitch: 1 + this.rpm * revs, volume: vehicle.wrecked ? 0 : 0.5 + 0.3 * this.load + 0.25 * this.rpm });
    if (shifted && control.throttle > 0.3) audio.play('vehicles.shift', { pitch: sizePitch(vehicle) });
    this.tyres(vehicle, control);
    this.boosting(vehicle);
    this.reverseBeep(dt, vehicle);
  }

  /** Eases the revs towards where the gear and speed put them; true on an upshift. */
  private revs(dt: number, vehicle: Vehicle, control: Drive, gears: number): boolean {
    const speed = vehicle.speed;
    let target: number;
    let shifted = false;
    if (speed < -0.3) {
      this.gear = 0;
      target = Math.min(1, -speed / REVERSE_TOP) * 0.75;
    } else {
      const share = Math.abs(speed) / vehicle.spec.maxSpeed;
      while (this.gear < gears - 1 && share > gearStart(this.gear + 1, gears)) {
        this.gear++;
        shifted = true;
      }
      while (this.gear > 0 && share < gearStart(this.gear, gears) - 0.04) this.gear--;
      const from = gearStart(this.gear, gears);
      const through = (share - from) / (gearStart(this.gear + 1, gears) - from);
      target = THREE.MathUtils.clamp(this.gear === 0 ? through : SHIFT_DROP + (1 - SHIFT_DROP) * through, 0, 1.15);
    }
    target += 0.12 * this.load * (1 - Math.min(1, target)) * (control.throttle > 0 ? 1 : 0);
    this.rpm += (target - this.rpm) * Math.min(1, dt * (shifted ? 25 : 7));
    return shifted;
  }

  private tyres(vehicle: Vehicle, control: Drive) {
    const forward = vehicle.speed;
    const slide = THREE.MathUtils.clamp((Math.abs(vehicle.slip) - 1.2) / 5, 0, 1);
    const braking = control.throttle < -0.5 && forward > 9 ? THREE.MathUtils.clamp((forward - 9) / 18, 0, 0.6) : 0;
    const loose = (1 - vehicle.traction) * Math.min(1, Math.abs(forward) / 12);
    const amount = vehicle.wrecked ? 0 : Math.max(slide, braking, loose);
    if (amount < 0.06 && !this.squeal) return;
    this.squeal ??= audio.loop('vehicles.squeal', { volume: 0 });
    this.squeal.set({ volume: amount < 0.06 ? 0 : amount, pitch: 0.92 + 0.12 * amount + 0.002 * Math.abs(forward) });
  }

  private boosting(vehicle: Vehicle) {
    if (vehicle.boosting && !this.boost) this.boost = audio.loop('vehicles.boost', { volume: 1 });
    else if (!vehicle.boosting && this.boost) {
      this.boost.stop(0.4);
      this.boost = null;
    }
    this.boost?.set({ pitch: 0.9 + 0.006 * Math.abs(vehicle.speed) });
  }

  private reverseBeep(dt: number, vehicle: Vehicle) {
    if (!BEEPERS.has(vehicle.spec.kind) || vehicle.speed > -0.3) {
      this.beepIn = 0;
      return;
    }
    this.beepIn -= dt;
    if (this.beepIn > 0) return;
    this.beepIn = BEEP_EVERY;
    audio.play('vehicles.reverseBeep');
  }

  /** One loop for all moving traffic in earshot, placed at their weighted middle and as loud as how many are near. */
  private trafficBed(frame: VehicleSoundFrame) {
    let weight = 0;
    let pace = 0;
    let x = 0;
    let z = 0;
    for (const vehicle of frame.everyone) {
      if (vehicle === frame.driving || vehicle.wrecked || (!vehicle.cruising && Math.abs(vehicle.speed) < 1)) continue;
      const distance = Math.hypot(vehicle.x - frame.x, vehicle.z - frame.z);
      if (distance >= TRAFFIC_REACH) continue;
      const near = (1 - distance / TRAFFIC_REACH) ** 2 * (0.4 + 0.6 * Math.min(1, Math.abs(vehicle.speed) / 10)) * Math.min(2, Math.sqrt(vehicle.mass / 1500));
      weight += near;
      pace += near * Math.min(1.5, Math.abs(vehicle.speed) / 12);
      x += near * vehicle.x;
      z += near * vehicle.z;
    }
    if (weight < 0.01 && !this.traffic) return;
    this.traffic ??= audio.loop('vehicles.traffic', { volume: 0 });
    if (weight >= 0.01) {
      this.bed.x = x / weight;
      this.bed.z = z / weight;
    }
    this.traffic.set({ volume: weight < 0.01 ? 0 : Math.min(1.2, weight), pitch: 0.8 + 0.35 * (weight > 0 ? pace / weight : 0), at: this.bed });
  }

  private nearestFire(frame: VehicleSoundFrame) {
    let best: Vehicle | null = null;
    let bestDistance = FIRE_REACH;
    for (const vehicle of frame.everyone) {
      if (!vehicle.burning && !(vehicle.wrecked && vehicle.wreckTime < HULK_FIRE)) continue;
      const distance = Math.hypot(vehicle.x - frame.x, vehicle.z - frame.z);
      if (distance < bestDistance) {
        best = vehicle;
        bestDistance = distance;
      }
    }
    if (!best && !this.fire) return;
    this.fire ??= audio.loop('vehicles.fire', { volume: 0 });
    if (!best) {
      this.fire.set({ volume: 0 });
      return;
    }
    const left = best.wrecked ? 1 - best.wreckTime / HULK_FIRE : Math.min(1, 0.4 + best.burnTime / Math.max(1, best.fuse));
    this.fire.set({ volume: left * Math.min(1.4, Math.sqrt(best.mass / 1500)), at: { x: best.x, z: best.z } });
  }

  /** Sirens on the nearest few chasing police cars; the rest stay quiet so the loop cap is left for everything else. */
  private wail(frame: VehicleSoundFrame) {
    const near = frame.sirens
      .map((pilot) => ({ car: pilot.vehicle, distance: Math.hypot(pilot.vehicle.x - frame.x, pilot.vehicle.z - frame.z) }))
      .filter((entry) => entry.distance < SIREN_REACH && !entry.car.wrecked)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, SIRENS)
      .map((entry) => entry.car);
    for (const [car, siren] of this.sirens) {
      if (near.includes(car)) continue;
      siren.stop(0.5);
      this.sirens.delete(car);
    }
    for (const car of near) {
      const at = { x: car.x, z: car.z };
      const siren = this.sirens.get(car) ?? audio.loop('police.siren', { volume: 1, at });
      this.sirens.set(car, siren);
      siren.set({ at });
    }
  }
}
