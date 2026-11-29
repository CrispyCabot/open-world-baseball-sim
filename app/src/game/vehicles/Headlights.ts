import type { CarLook } from '@owbs/shared';
import * as THREE from 'three';
import { haloTexture } from '../ballpark/management/canvases.js';
import { styledParts } from './carStyle.js';
import type { Vehicle } from './Vehicle.js';

const TINT = '#fff2d8';
const LUX = 12;
const RANGE = 40;
const CONE = 0.36;
const PENUMBRA = 0.7;
/** Gentler than physical, so the road stays lit a long way ahead instead of only under the bumper. */
const DECAY = 0.5;
/** Where the light's axis meets the road, in metres ahead of the lamps. */
const AIM = 14;
const BEAM_LENGTH = 7;
const BEAM_SPREAD = 1.2;
const BEAM_FLATTEN = 0.4;
const BEAM_DIP = 0.035;
const BEAM_GLOW = 0.16;
const HALO_SIZE = 0.85;
const SWITCH_RATE = 12;
const LENS_DAY = 0.4;
const LENS_ON = 2.4;
const DOWN = new THREE.Vector3(0, -1, 0);
const AHEAD = new THREE.Vector3(0, -Math.sin(BEAM_DIP), Math.cos(BEAM_DIP));

function beamGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(0.07, BEAM_SPREAD, BEAM_LENGTH, 16, 1, true).translate(0, -BEAM_LENGTH / 2, 0).scale(1, 1, BEAM_FLATTEN);
  const position = geometry.getAttribute('position');
  const colours = new Float32Array(position.count * 3);
  for (let n = 0; n < position.count; n++) {
    const fade = (1 + position.getY(n) / BEAM_LENGTH) ** 2;
    colours.set([fade, fade * 0.97, fade * 0.88], n * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** The left and right lamp in vehicle space, from the front headlight parts (not a bus's lit destination sign). */
function lampSpots(vehicle: Vehicle): [THREE.Vector3, THREE.Vector3] {
  const { spec } = vehicle;
  const lamps = styledParts(spec, vehicle.look).filter((part) => part.finish === 'headlight' && part.z[0] + part.z[1] > 0 && part.y[0] + part.y[1] < 3.6);
  const front = lamps.length ? Math.max(...lamps.map((part) => part.z[1])) : spec.length / 2;
  const height = lamps.length ? average(lamps.map((part) => (part.y[0] + part.y[1]) / 2)) : 0.7;
  const offsets = lamps.map((part) => Math.abs(((part.x?.[0] ?? 0) + (part.x?.[1] ?? 0)) / 2)).filter((x) => x > 0.05);
  const across = offsets.length ? average(offsets) : spec.width / 2 - 0.35;
  return [new THREE.Vector3(-across, height, front), new THREE.Vector3(across, height, front)];
}

function approach(current: number, target: number, step: number): number {
  return current < target ? Math.min(target, current + step) : Math.max(target, current - step);
}

/**
 * The driven vehicle's headlights: one spot light that casts no shadow and is always in the scene (dark on foot, so
 * the light count never changes), two soft additive beams and two halos, all placed on the vehicle every frame.
 */
export class Headlights {
  readonly group = new THREE.Group();
  /** Whether they are switched on; false on foot. */
  on = false;
  private readonly spot = new THREE.SpotLight(TINT, 0, RANGE, CONE, PENUMBRA, DECAY);
  private readonly beam = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  private readonly halo = new THREE.SpriteMaterial({ map: haloTexture(), color: TINT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
  private readonly beams: THREE.Mesh[];
  private readonly halos: THREE.Sprite[];
  private vehicle: Vehicle | null = null;
  private look: CarLook | null = null;
  /** Set once the player switches them during this drive, so dusk and dawn stop switching them. */
  private chosen = false;
  private level = 0;

  constructor() {
    const geometry = beamGeometry();
    this.beams = [0, 1].map(() => new THREE.Mesh(geometry, this.beam));
    this.halos = [0, 1].map(() => new THREE.Sprite(this.halo));
    for (const beam of this.beams) {
      beam.quaternion.setFromUnitVectors(DOWN, AHEAD);
      beam.visible = false;
    }
    for (const halo of this.halos) {
      halo.scale.setScalar(HALO_SIZE);
      halo.visible = false;
    }
    this.group.add(this.spot, this.spot.target, ...this.beams, ...this.halos);
  }

  get driving(): boolean {
    return this.vehicle !== null;
  }

  /** Takes over a vehicle's lights for a drive; they start on after dark and off by day. */
  attach(vehicle: Vehicle, night: boolean) {
    this.vehicle = vehicle;
    this.chosen = false;
    this.on = night;
    this.level = night ? 1 : 0;
    this.fit(vehicle);
  }

  detach() {
    this.vehicle?.setLamps(null);
    this.vehicle = null;
    this.look = null;
    this.on = false;
    this.level = 0;
    this.spot.intensity = 0;
    for (const object of [...this.beams, ...this.halos]) object.visible = false;
  }

  toggle() {
    if (!this.vehicle) return;
    this.on = !this.on;
    this.chosen = true;
  }

  update(dt: number, night: boolean, darkness: number) {
    const vehicle = this.vehicle;
    if (!vehicle) return;
    if (!this.chosen) this.on = night;
    if (vehicle.look !== this.look) this.fit(vehicle);
    this.level = approach(this.level, this.on ? 1 : 0, SWITCH_RATE * dt);
    const dark = THREE.MathUtils.clamp(darkness, 0, 1);
    this.group.position.set(vehicle.x, vehicle.y, vehicle.z);
    this.group.rotation.set(0, vehicle.heading, 0);
    this.spot.intensity = LUX * this.level * (0.25 + 0.75 * dark);
    const glow = BEAM_GLOW * this.level * dark;
    this.beam.color.setScalar(glow);
    this.halo.opacity = this.level * (0.3 + 0.7 * dark);
    for (const beam of this.beams) beam.visible = glow > 0.002;
    for (const halo of this.halos) halo.visible = this.halo.opacity > 0.01;
    const off = LENS_DAY * (1 - dark);
    vehicle.setLamps(THREE.MathUtils.lerp(off, LENS_DAY + LENS_ON * Math.max(dark, 0.35), this.level));
  }

  private fit(vehicle: Vehicle) {
    this.look = vehicle.look;
    const lamps = lampSpots(vehicle);
    lamps.forEach((lamp, n) => {
      this.beams[n]?.position.copy(lamp);
      this.halos[n]?.position.set(lamp.x, lamp.y, lamp.z + 0.06);
    });
    const [left] = lamps;
    this.spot.position.set(0, left.y, left.z);
    this.spot.target.position.set(0, 0, left.z + AIM);
  }
}
