import * as THREE from 'three';
import type { ParticleLook } from './ParticleLook.js';

const PX = 0;
const PY = 1;
const PZ = 2;
const VX = 3;
const VY = 4;
const VZ = 5;
const AGE = 6;
const LIFE = 7;
const S0 = 8;
const S1 = 9;
const R0 = 10;
const G0 = 11;
const B0 = 12;
const R1 = 13;
const G1 = 14;
const B1 = 15;
const ALPHA = 16;
const DRAG = 17;
const LIFT = 18;
const STRIDE = 19;

function between(range: readonly [number, number]): number {
  return range[0] + Math.random() * (range[1] - range[0]);
}

const vertexShader = `attribute float aSize;
attribute vec4 aColor;
uniform float uScale;
uniform float uFogNear;
uniform float uFogFar;
varying vec4 vColor;
varying float vFog;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const fragmentShader = `uniform float uGlow;
uniform float uLight;
uniform vec3 uFogColor;
varying vec4 vColor;
varying float vFog;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float soft = 1.0 - smoothstep(0.15, 1.0, d);
  if (uGlow > 0.5) {
    gl_FragColor = vec4(vColor.rgb, vColor.a * soft * (1.0 - vFog));
  } else {
    float puff = soft * (0.75 + 0.25 * sin(c.x * 9.0 + c.y * 7.0));
    gl_FragColor = vec4(mix(vColor.rgb * uLight, uFogColor, vFog), vColor.a * puff);
  }
}`;

/** A fixed pool of soft round sprites, either glowing (fire, sparks) or blended (smoke), updated on the CPU. */
export class Particles {
  readonly points: THREE.Points;
  private readonly data: Float32Array;
  private readonly positions: Float32Array;
  private readonly sizes: Float32Array;
  private readonly colors: Float32Array;
  private readonly material: THREE.ShaderMaterial;
  private count = 0;

  constructor(
    private readonly capacity: number,
    glow: boolean,
  ) {
    this.data = new Float32Array(capacity * STRIDE);
    this.positions = new Float32Array(capacity * 3);
    this.sizes = new Float32Array(capacity);
    this.colors = new Float32Array(capacity * 4);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 4).setUsage(THREE.DynamicDrawUsage));
    geometry.setDrawRange(0, 0);
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uScale: { value: 400 },
        uGlow: { value: glow ? 1 : 0 },
        uLight: { value: 1 },
        uFogNear: { value: 70 },
        uFogFar: { value: 280 },
        uFogColor: { value: new THREE.Color() },
      },
    });
    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = glow ? 3 : 2;
  }

  /** Pixels per metre at one metre away, from the drawing buffer height and the camera's field of view. */
  setScale(scale: number) {
    this.setUniform('uScale', scale);
  }

  setLight(light: number) {
    this.setUniform('uLight', light);
  }

  setFog(fog: THREE.Fog) {
    this.setUniform('uFogNear', fog.near);
    this.setUniform('uFogFar', fog.far);
    const color = this.material.uniforms.uFogColor?.value;
    if (color instanceof THREE.Color) color.copy(fog.color).convertLinearToSRGB();
  }

  emit(look: ParticleLook, x: number, y: number, z: number, vx: number, vy: number, vz: number, scale = 1) {
    if (this.count >= this.capacity) return;
    const o = this.count++ * STRIDE;
    const d = this.data;
    d[o + PX] = x;
    d[o + PY] = y;
    d[o + PZ] = z;
    d[o + VX] = vx;
    d[o + VY] = vy;
    d[o + VZ] = vz;
    d[o + AGE] = 0;
    d[o + LIFE] = between(look.life);
    const size = between(look.size) * scale;
    d[o + S0] = size;
    d[o + S1] = size * look.grow;
    d[o + R0] = look.start.r;
    d[o + G0] = look.start.g;
    d[o + B0] = look.start.b;
    d[o + R1] = look.end.r;
    d[o + G1] = look.end.g;
    d[o + B1] = look.end.b;
    d[o + ALPHA] = look.alpha;
    d[o + DRAG] = look.drag;
    d[o + LIFT] = look.lift;
  }

  update(dt: number) {
    const d = this.data;
    let n = 0;
    while (n < this.count) {
      const o = n * STRIDE;
      const age = (d[o + AGE] ?? 0) + dt;
      const life = d[o + LIFE] ?? 1;
      if (age >= life) {
        this.count--;
        d.copyWithin(o, this.count * STRIDE, this.count * STRIDE + STRIDE);
        continue;
      }
      d[o + AGE] = age;
      const damp = Math.max(0, 1 - (d[o + DRAG] ?? 0) * dt);
      let vx = (d[o + VX] ?? 0) * damp;
      let vy = (d[o + VY] ?? 0) * damp + (d[o + LIFT] ?? 0) * dt;
      let vz = (d[o + VZ] ?? 0) * damp;
      const x = (d[o + PX] ?? 0) + vx * dt;
      let y = (d[o + PY] ?? 0) + vy * dt;
      const z = (d[o + PZ] ?? 0) + vz * dt;
      if (y < 0.03) {
        y = 0.03;
        vy = Math.abs(vy) * 0.3;
        vx *= 0.6;
        vz *= 0.6;
      }
      d[o + VX] = vx;
      d[o + VY] = vy;
      d[o + VZ] = vz;
      d[o + PX] = x;
      d[o + PY] = y;
      d[o + PZ] = z;
      const t = age / life;
      const ease = 1 - (1 - t) * (1 - t);
      this.positions[n * 3] = x;
      this.positions[n * 3 + 1] = y;
      this.positions[n * 3 + 2] = z;
      const s0 = d[o + S0] ?? 0;
      this.sizes[n] = s0 + ((d[o + S1] ?? 0) - s0) * ease;
      const c = n * 4;
      const r0 = d[o + R0] ?? 0;
      const g0 = d[o + G0] ?? 0;
      const b0 = d[o + B0] ?? 0;
      this.colors[c] = r0 + ((d[o + R1] ?? 0) - r0) * t;
      this.colors[c + 1] = g0 + ((d[o + G1] ?? 0) - g0) * t;
      this.colors[c + 2] = b0 + ((d[o + B1] ?? 0) - b0) * t;
      this.colors[c + 3] = (d[o + ALPHA] ?? 0) * Math.min(1, t * 10) * Math.pow(1 - t, 1.3);
      n++;
    }
    const geometry = this.points.geometry;
    geometry.setDrawRange(0, this.count);
    for (const name of ['position', 'aSize', 'aColor']) {
      const attribute = geometry.getAttribute(name);
      if (attribute instanceof THREE.BufferAttribute) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, this.count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
  }

  private setUniform(name: string, value: number) {
    const uniform = this.material.uniforms[name];
    if (uniform) uniform.value = value;
  }
}
