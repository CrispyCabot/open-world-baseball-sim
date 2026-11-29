import * as THREE from 'three';
import type { City } from './City.js';
import type { Crashes } from './crash/Crashes.js';
import { DAY, NIGHT, SUN_OFFSET, TWILIGHT, skyDome } from './sky.js';
import type { SkyMood } from './SkyMood.js';
import { darkness, sunDirection } from './time/sun.js';

const SUN_DISTANCE = SUN_OFFSET.length();
/** Sun heights where twilight turns into day above and into night below. */
const DAY_ABOVE = 0.25;
const NIGHT_BELOW = -0.2;
/** The light never comes in flatter than this, so shadows stay a sensible length at dawn and dusk. */
const LOWEST_LIGHT = 0.15;
const DARKNESS_STEP = 0.01;
const SUN_DISC = 2.2;
const MOON = new THREE.Color('#dfe6ff');
const OUTDOOR_GROUND = new THREE.Color('#6b6254');
/**
 * Indoors the hemisphere stands in for the rooms' own lights: raised until it and a share of the sun or moon reach
 * INDOOR_LIGHT, so a room at night is as bright as by day, when the sun reaches in through the unshadowed interior.
 */
const INDOOR_LIGHT = 2;
const SUN_SHARE = 0.5;
const INDOOR_SKY = new THREE.Color('#fff1dc');
const INDOOR_GROUND = new THREE.Color('#8a7a66');
const INDOOR_EASE = 4;

function colours(mood: SkyMood) {
  return {
    top: new THREE.Color(mood.top),
    bottom: new THREE.Color(mood.bottom),
    fog: new THREE.Color(mood.fog),
    hemisphere: new THREE.Color(mood.hemisphere),
    sunColor: new THREE.Color(mood.sunColor),
    glow: new THREE.Color(mood.glow).multiplyScalar(mood.glowStrength),
    sky: mood.sky,
    sun: mood.sun,
  };
}

type Shade = ReturnType<typeof colours>;

function smooth(from: number, to: number, value: number): number {
  return THREE.MathUtils.smoothstep(value, from, to);
}

/**
 * The sky, sun, moon, fog and city lights for a time of day. Recolours only when the time changes, into colours made
 * once, so a frame allocates nothing.
 */
export class Daylight {
  readonly sky = skyDome();
  readonly hemisphere = new THREE.HemisphereLight('#cfe3ff', OUTDOOR_GROUND, 1);
  readonly sun = new THREE.DirectionalLight('#ffffff', 2);
  readonly fog = new THREE.Fog('#ffffff', 70, 280);
  /** 0 in daylight, 1 once the night lights are fully on. */
  darkness = -1;
  night = false;
  /** 0 outdoors, 1 inside a building, eased so walking through a door fades the room's light in. */
  indoors = 0;
  private readonly day = colours(DAY);
  private readonly twilight = colours(TWILIGHT);
  private readonly dusk = colours(NIGHT);
  private readonly mix = colours(DAY);
  private readonly direction = new THREE.Vector3();
  private readonly light = new THREE.Vector3(0, 1, 0);
  private shownAt = Number.NaN;

  constructor(
    private readonly city: City,
    private readonly crashes: Crashes,
  ) {}

  update(secondsOfDay: number, focus: THREE.Vector3, camera: THREE.Vector3) {
    this.sky.position.copy(camera);
    if (secondsOfDay !== this.shownAt) {
      this.shownAt = secondsOfDay;
      this.recolour(secondsOfDay);
    }
    this.sun.position.copy(focus).addScaledVector(this.light, SUN_DISTANCE);
    this.sun.target.position.copy(focus);
  }

  /** Call every frame with whether the player is inside a building. */
  shelter(inside: boolean, dt: number) {
    const target = inside ? 1 : 0;
    if (this.indoors === target) return;
    this.indoors = target > this.indoors ? Math.min(1, this.indoors + INDOOR_EASE * dt) : Math.max(0, this.indoors - INDOOR_EASE * dt);
    this.fill();
  }

  private fill() {
    const { mix, hemisphere } = this;
    const room = Math.max(mix.sky, INDOOR_LIGHT - SUN_SHARE * this.sun.intensity);
    const warmth = this.indoors * (1 - mix.sky / room);
    hemisphere.color.lerpColors(mix.hemisphere, INDOOR_SKY, warmth);
    hemisphere.groundColor.lerpColors(OUTDOOR_GROUND, INDOOR_GROUND, warmth);
    hemisphere.intensity = THREE.MathUtils.lerp(mix.sky, room, this.indoors);
  }

  private recolour(secondsOfDay: number) {
    const sun = sunDirection(secondsOfDay, this.direction);
    const height = sun.y;
    if (height >= 0) this.blend(this.twilight, this.day, smooth(0, DAY_ABOVE, height));
    else this.blend(this.dusk, this.twilight, smooth(NIGHT_BELOW, 0, height));
    const { mix } = this;
    const uniforms = this.sky.material.uniforms;
    uniforms.top?.value.copy(mix.top);
    uniforms.bottom?.value.copy(mix.bottom);
    uniforms.glow?.value.copy(mix.glow);
    uniforms.sunDir?.value.copy(sun);
    uniforms.sunColor?.value.copy(mix.sunColor).multiplyScalar(SUN_DISC * smooth(-0.04, 0.02, height));
    uniforms.moonColor?.value.copy(MOON).multiplyScalar(1 - smooth(-0.15, -0.02, height));
    this.fog.color.copy(mix.fog);

    const up = height >= 0;
    this.light.copy(sun);
    if (!up) this.light.negate();
    this.light.y = Math.max(this.light.y, LOWEST_LIGHT);
    this.light.normalize();
    this.sun.intensity = up ? mix.sun * smooth(0, 0.08, height) : this.dusk.sun * smooth(0, 0.12, -height);
    this.sun.color.copy(up ? mix.sunColor : this.dusk.sunColor);
    this.fill();

    const dark = darkness(height);
    this.night = dark >= 0.5;
    const settled = (dark === 0 || dark === 1) && dark !== this.darkness;
    if (!settled && Math.abs(dark - this.darkness) < DARKNESS_STEP) return;
    this.darkness = dark;
    this.city.setDarkness(dark);
    this.crashes.setDarkness(dark);
  }

  private blend(from: Shade, to: Shade, t: number) {
    const { mix } = this;
    mix.top.lerpColors(from.top, to.top, t);
    mix.bottom.lerpColors(from.bottom, to.bottom, t);
    mix.fog.lerpColors(from.fog, to.fog, t);
    mix.hemisphere.lerpColors(from.hemisphere, to.hemisphere, t);
    mix.sunColor.lerpColors(from.sunColor, to.sunColor, t);
    mix.glow.lerpColors(from.glow, to.glow, t);
    mix.sky = THREE.MathUtils.lerp(from.sky, to.sky, t);
    mix.sun = THREE.MathUtils.lerp(from.sun, to.sun, t);
  }
}
