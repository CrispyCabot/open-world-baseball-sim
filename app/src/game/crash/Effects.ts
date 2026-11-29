import * as THREE from 'three';
import { Debris } from './Debris.js';
import type { ParticleLook } from './ParticleLook.js';
import type { Ring } from './Ring.js';
import { Particles } from './Particles.js';

const color = (r: number, g: number, b: number) => new THREE.Color(r, g, b);

export const LOOKS = {
  spark: { glow: true, life: [0.25, 0.6], size: [0.07, 0.12], grow: 0.5, start: color(1, 0.9, 0.6), end: color(1, 0.35, 0.08), alpha: 1, drag: 0.6, lift: -14 },
  ember: { glow: true, life: [0.9, 1.8], size: [0.06, 0.11], grow: 0.6, start: color(1, 0.7, 0.3), end: color(1, 0.22, 0.04), alpha: 1, drag: 0.8, lift: 1.4 },
  boost: { glow: true, life: [0.08, 0.16], size: [0.26, 0.4], grow: 0.35, start: color(0.62, 0.84, 1), end: color(1, 0.42, 0.12), alpha: 0.9, drag: 3, lift: 0.4 },
  flame: { glow: true, life: [0.45, 0.85], size: [0.8, 1.3], grow: 0.35, start: color(1, 0.78, 0.35), end: color(0.85, 0.16, 0.03), alpha: 0.8, drag: 1.4, lift: 3 },
  fireball: { glow: true, life: [0.5, 1.1], size: [1.8, 2.8], grow: 2.2, start: color(1, 0.95, 0.75), end: color(0.8, 0.14, 0.02), alpha: 0.95, drag: 3.5, lift: 4 },
  flash: { glow: true, life: [0.12, 0.18], size: [10, 12], grow: 1.6, start: color(1, 0.97, 0.85), end: color(1, 0.6, 0.25), alpha: 1, drag: 0, lift: 0 },
  greySmoke: { glow: false, life: [2.2, 3.4], size: [0.5, 0.8], grow: 5, start: color(0.72, 0.72, 0.72), end: color(0.62, 0.62, 0.62), alpha: 0.32, drag: 0.6, lift: 1.2 },
  darkSmoke: { glow: false, life: [2.5, 4], size: [0.7, 1], grow: 5, start: color(0.34, 0.33, 0.32), end: color(0.3, 0.3, 0.3), alpha: 0.45, drag: 0.6, lift: 1.3 },
  blackSmoke: { glow: false, life: [3, 5], size: [0.9, 1.3], grow: 5, start: color(0.09, 0.085, 0.08), end: color(0.17, 0.16, 0.15), alpha: 0.6, drag: 0.5, lift: 1.6 },
  dust: { glow: false, life: [1, 2], size: [0.8, 1.2], grow: 3, start: color(0.55, 0.5, 0.45), end: color(0.62, 0.59, 0.54), alpha: 0.3, drag: 2.2, lift: 0.2 },
} satisfies Record<string, ParticleLook>;

const RING_LIFE = 0.45;
const SCORCHES = 40;
const FIRE_LIGHTS = 2;
const FLASH_LIFE = 0.5;
const CANDIDATES = 24;
const GLASS = new THREE.Color('#6f8494');
const CHARRED = new THREE.Color('#1d1a17');

function scorchTexture(): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const angle = Math.atan2(dy, dx);
      const edge = 0.42 + 0.06 * Math.sin(angle * 5) + 0.03 * Math.sin(angle * 11 + 1);
      const fade = 1 - THREE.MathUtils.smoothstep(Math.hypot(dx, dy), edge * 0.35, edge);
      const o = (y * size + x) * 4;
      data[o] = 14;
      data[o + 1] = 12;
      data[o + 2] = 10;
      data[o + 3] = Math.round(fade * 225);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.needsUpdate = true;
  return texture;
}

/** Everything a crash draws apart from the vehicles: sparks, smoke, fire, explosions, debris, scorch marks and firelight. */
export class Effects {
  readonly group = new THREE.Group();
  private readonly glow = new Particles(1400, true);
  private readonly smoke = new Particles(1800, false);
  private readonly debris = new Debris(160);
  private readonly rings: Ring[] = [];
  private readonly scorches: THREE.InstancedMesh;
  private nextScorch = 0;
  private readonly lights: THREE.PointLight[] = [];
  private readonly candidates = new Float32Array(CANDIDATES * 4);
  private candidateCount = 0;
  private readonly taken = new Uint8Array(CANDIDATES);
  private flashAge = FLASH_LIFE;
  private readonly flashAt = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly paint = new THREE.Color();

  constructor() {
    this.group.add(this.glow.points, this.smoke.points, this.debris.mesh);
    for (let n = 0; n < 3; n++) {
      const material = new THREE.MeshBasicMaterial({
        color: '#ffd9a8',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), material);
      mesh.visible = false;
      this.rings.push({ mesh, age: RING_LIFE, radius: 1 });
      this.group.add(mesh);
    }
    const scorchMaterial = new THREE.MeshBasicMaterial({
      map: scorchTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.scorches = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), scorchMaterial, SCORCHES);
    this.scorches.count = 0;
    this.scorches.frustumCulled = false;
    this.group.add(this.scorches);
    for (let n = 0; n < FIRE_LIGHTS; n++) {
      const light = new THREE.PointLight('#ff7a2e', 0, 30, 2);
      this.lights.push(light);
      this.group.add(light);
    }
  }

  resize(height: number, fov: number) {
    const scale = height / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    this.glow.setScale(scale);
    this.smoke.setScale(scale);
  }

  setDarkness(darkness: number) {
    this.smoke.setLight(1 - 0.72 * darkness);
  }

  puff(look: ParticleLook, x: number, y: number, z: number, vx: number, vy: number, vz: number, scale = 1) {
    (look.glow ? this.glow : this.smoke).emit(look, x, y, z, vx, vy, vz, scale);
  }

  /** Sparks thrown back along (dx, dz), the way out of whatever was hit. */
  sparks(x: number, y: number, z: number, dx: number, dz: number, count: number, speed: number) {
    for (let n = 0; n < count; n++) {
      const s = speed * (0.4 + Math.random() * 0.8);
      this.glow.emit(
        LOOKS.spark,
        x,
        y,
        z,
        (dx + (Math.random() - 0.5) * 1.6) * s,
        (0.3 + Math.random() * 0.9) * s,
        (dz + (Math.random() - 0.5) * 1.6) * s,
      );
    }
  }

  /** Bits of body and glass knocked off in a hard crash. */
  bits(x: number, y: number, z: number, dx: number, dz: number, count: number, paint: string) {
    this.paint.set(paint);
    for (let n = 0; n < count; n++) {
      const s = 2 + Math.random() * 4;
      this.debris.emit(
        x,
        y,
        z,
        (dx + (Math.random() - 0.5) * 1.4) * s,
        1.5 + Math.random() * 3,
        (dz + (Math.random() - 0.5) * 1.4) * s,
        0.12 + Math.random() * 0.16,
        Math.random() < 0.35 ? GLASS : this.paint,
      );
    }
  }

  /** Asks for firelight here this frame; the brightest few near the camera get one of the lights. */
  fireLight(x: number, y: number, z: number, strength: number) {
    if (this.candidateCount >= CANDIDATES) return;
    const o = this.candidateCount++ * 4;
    this.candidates[o] = x;
    this.candidates[o + 1] = y;
    this.candidates[o + 2] = z;
    this.candidates[o + 3] = strength;
  }

  explosion(x: number, y: number, z: number, size: number, paint: string, ground: number) {
    this.glow.emit(LOOKS.flash, x, y, z, 0, 0, 0, size);
    for (let n = 0; n < 70; n++) {
      const [dx, dy, dz] = this.direction(0.25);
      const s = (4 + Math.random() * 9) * size;
      this.glow.emit(LOOKS.fireball, x + dx, y + dy * 0.5, z + dz, dx * s, dy * s, dz * s, size);
    }
    for (let n = 0; n < 45; n++) {
      const [dx, dy, dz] = this.direction(0.1);
      const s = (1.5 + Math.random() * 5) * size;
      this.smoke.emit(LOOKS.blackSmoke, x + dx, y + dy, z + dz, dx * s, dy * s + 1.5, dz * s, 2 * size);
    }
    for (let n = 0; n < 24; n++) {
      const a = Math.random() * Math.PI * 2;
      const s = (5 + Math.random() * 6) * size;
      this.smoke.emit(LOOKS.dust, x + Math.cos(a), ground + 0.3, z + Math.sin(a), Math.cos(a) * s, 0.4, Math.sin(a) * s, 1.5 * size);
    }
    for (let n = 0; n < 60; n++) {
      const [dx, dy, dz] = this.direction(0.2);
      const s = 8 + Math.random() * 14;
      this.glow.emit(LOOKS.spark, x, y, z, dx * s, dy * s + 3, dz * s, 1.4);
    }
    this.paint.set(paint);
    for (let n = 0; n < 24; n++) {
      const [dx, , dz] = this.direction(0);
      const s = 4 + Math.random() * 9;
      const chunk = Math.random() < 0.5 ? this.paint : CHARRED;
      this.debris.emit(x, y, z, dx * s, 5 + Math.random() * 8, dz * s, 0.25 + Math.random() * 0.4, chunk, 8 + Math.random() * 6);
    }
    const ring = this.rings.reduce((oldest, candidate) => (candidate.age > oldest.age ? candidate : oldest));
    ring.age = 0;
    ring.radius = 9 * size;
    ring.mesh.position.set(x, ground + 0.15, z);
    ring.mesh.visible = true;
    this.scorch(x, ground, z, 5.5 * size);
    this.flashAge = 0;
    this.flashAt.set(x, y + 1, z);
  }

  update(dt: number, camera: THREE.Camera, fog: THREE.Fog) {
    this.glow.setFog(fog);
    this.smoke.setFog(fog);
    this.glow.update(dt);
    this.smoke.update(dt);
    this.debris.update(dt);
    for (const ring of this.rings) {
      if (ring.age >= RING_LIFE) continue;
      ring.age += dt;
      const t = Math.min(1, ring.age / RING_LIFE);
      ring.mesh.scale.setScalar(0.5 + ring.radius * (1 - (1 - t) * (1 - t)));
      ring.mesh.material.opacity = 0.85 * (1 - t);
      ring.mesh.visible = t < 1;
    }
    this.placeLights(dt, camera.position);
    this.candidateCount = 0;
  }

  private placeLights(dt: number, eye: THREE.Vector3) {
    this.flashAge += dt;
    const flashing = this.flashAge < FLASH_LIFE;
    this.taken.fill(0);
    this.lights.forEach((light, slot) => {
      if (slot === 0 && flashing) {
        const t = 1 - this.flashAge / FLASH_LIFE;
        light.position.copy(this.flashAt);
        light.intensity = 1400 * t * t;
        return;
      }
      let best = -1;
      let bestScore = 0;
      for (let n = 0; n < this.candidateCount; n++) {
        if (this.taken[n]) continue;
        const o = n * 4;
        const d2 = ((this.candidates[o] ?? 0) - eye.x) ** 2 + ((this.candidates[o + 2] ?? 0) - eye.z) ** 2;
        const score = (this.candidates[o + 3] ?? 0) / (1 + d2 / 400);
        if (score > bestScore) {
          bestScore = score;
          best = n;
        }
      }
      if (best < 0) {
        light.intensity = 0;
        return;
      }
      this.taken[best] = 1;
      const o = best * 4;
      const now = performance.now();
      const flicker = 0.75 + 0.25 * Math.sin(now * 0.023 + slot * 2.1) * Math.sin(now * 0.041 + slot);
      light.position.set(this.candidates[o] ?? 0, (this.candidates[o + 1] ?? 0) + 1.2, this.candidates[o + 2] ?? 0);
      light.intensity = 45 * (this.candidates[o + 3] ?? 0) * flicker;
    });
  }

  /** A random unit direction, at least `rise` upwards. */
  private direction(rise: number): [number, number, number] {
    const a = Math.random() * Math.PI * 2;
    const up = rise + Math.random() * (1 - rise);
    const flat = Math.sqrt(1 - up * up);
    return [Math.cos(a) * flat, up, Math.sin(a) * flat];
  }

  private scorch(x: number, y: number, z: number, size: number) {
    this.matrix.makeRotationY(Math.random() * Math.PI * 2).scale(new THREE.Vector3(size, 1, size)).setPosition(x, y + 0.03, z);
    this.scorches.setMatrixAt(this.nextScorch, this.matrix);
    this.nextScorch = (this.nextScorch + 1) % SCORCHES;
    this.scorches.count = Math.min(SCORCHES, this.scorches.count + 1);
    this.scorches.instanceMatrix.needsUpdate = true;
  }
}
