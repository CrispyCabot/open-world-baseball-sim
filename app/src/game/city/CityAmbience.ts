import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { LoopHandle } from '../audio/LoopHandle.js';
import type { SoundPosition } from '../audio/SoundPosition.js';
import { HOME } from '../ballpark/field.js';
import { CITY_HALF, PARK_BLOCK, blockCenter } from '../layout.js';
import type { CitySoundState } from './CitySoundState.js';
import type { Doorway } from './Doorway.js';

const BELLS: ReadonlySet<Doorway> = new Set<Doorway>(['store', 'carStore', 'pizza', 'sketchy']);
const DOORS: ReadonlySet<Doorway> = new Set<Doorway>([...BELLS, 'gym', 'cages', 'police', 'ballpark']);
const FOUNTAIN: SoundPosition = { x: blockCenter(PARK_BLOCK.i), z: blockCenter(PARK_BLOCK.j) };
const STANDS: SoundPosition = { x: HOME.x, z: HOME.z + 30 };
/** How quickly the outdoor bed gives way to the room tone on stepping inside, per second. */
const SHELTER_RATE = 3;
/** Metres past the city's edge over which the traffic thins out to its quietest. */
const OUT_OF_TOWN = 150;
const PARK_BIRDS = 45;

const smoothstep = (value: number) => THREE.MathUtils.smoothstep(value, 0.3, 0.9);

/**
 * The city's background: distant traffic and wind with birds by day, crickets and the odd owl by night, muffled under
 * a room tone indoors; the park's fountain, the empty ballpark's hum, the pizza oven, and the doors walked through.
 */
export class CityAmbience {
  private readonly traffic = audio.loop('city.ambience.traffic', { volume: 0 });
  private readonly wind = audio.loop('city.ambience.wind', { volume: 0 });
  private readonly crickets = audio.loop('city.ambience.crickets', { volume: 0 });
  private readonly room = audio.loop('city.ambience.room', { volume: 0 });
  private readonly fountain = audio.loop('city.ambience.fountain', { volume: 0, at: FOUNTAIN });
  private readonly stands = audio.loop('city.ambience.stadium', { volume: 0, at: STANDS });
  private readonly oven: LoopHandle | null;
  private clock = 0;
  private inside = 0;
  /** Undefined until the first frame, so a game loaded indoors does not open a door. */
  private doorway: Doorway | null | undefined;
  private birdIn = 2;
  private owlIn = 30;
  private readonly spot: SoundPosition = { x: 0, z: 0 };

  constructor(oven: SoundPosition | null) {
    this.oven = oven ? audio.loop('city.pizza.oven', { volume: 0, at: oven }) : null;
  }

  update(dt: number, state: CitySoundState) {
    this.clock += dt;
    const { x, z, darkness, doorway, driving } = state;
    if (doorway !== this.doorway) {
      if (this.doorway !== undefined && !driving) this.walkThrough(this.doorway, doorway, x, z);
      this.doorway = doorway;
    }
    this.inside += ((doorway ? 1 : 0) - this.inside) * Math.min(1, dt * SHELTER_RATE);
    const inside = this.inside;
    const outdoors = 1 - 0.75 * inside;
    const muffle = 1 - 0.5 * inside;
    const day = 1 - darkness;
    const town = THREE.MathUtils.clamp(1 - (Math.max(Math.abs(x), Math.abs(z)) - CITY_HALF) / OUT_OF_TOWN, 0.25, 1);
    const cabin = driving ? 0.6 : 1;
    const t = this.clock;
    const gust = 0.7 + 0.3 * Math.sin(t * 0.21) * Math.sin(t * 0.083 + 1.3);
    this.traffic.set({ volume: (0.4 + 0.6 * day) * town * outdoors * cabin, pitch: muffle * (0.95 + 0.05 * Math.sin(t * 0.05)) });
    this.wind.set({ volume: (0.55 + 0.45 * (1 - town)) * gust * outdoors * cabin, pitch: muffle * (0.85 + 0.3 * gust) });
    this.crickets.set({ volume: smoothstep(darkness) * (1 - 0.9 * inside) * cabin });
    this.room.set({ volume: inside });
    this.fountain.set({ volume: outdoors });
    this.stands.set({ volume: state.stands && !state.gameOn ? 0.8 * outdoors : 0 });
    this.oven?.set({ volume: doorway === 'pizza' ? 1 : 0.3 * outdoors });
    this.wildlife(dt, x, z, day * (1 - inside) * (driving ? 0.4 : 1), darkness);
  }

  /** A door swings for the building on whichever side of the step has one, and a shop's bell rings over it. */
  private walkThrough(from: Doorway | null, to: Doorway | null, x: number, z: number) {
    const door = to ?? from;
    if (!door || !DOORS.has(door)) return;
    const at = { x, z };
    audio.play('city.door', { at });
    if (BELLS.has(door)) audio.play('city.bell', { at, volume: to ? 1 : 0.6 });
  }

  /** Birds round the listener by day, thicker near the park, and an owl far off now and then at night. */
  private wildlife(dt: number, x: number, z: number, chorus: number, darkness: number) {
    this.birdIn -= dt;
    if (this.birdIn <= 0) {
      const park = Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < PARK_BIRDS;
      this.birdIn = (1.5 + Math.random() * 4.5) * (park ? 0.5 : 1);
      if (chorus > 0.2) audio.play('city.ambience.bird', { at: this.around(x, z, 8, 30), volume: chorus });
    }
    this.owlIn -= dt;
    if (this.owlIn <= 0) {
      this.owlIn = 25 + Math.random() * 40;
      if (darkness > 0.7 && this.inside < 0.5) audio.play('city.ambience.owl', { at: this.around(x, z, 30, 60) });
    }
  }

  private around(x: number, z: number, near: number, far: number): SoundPosition {
    const angle = Math.random() * Math.PI * 2;
    const distance = near + Math.random() * (far - near);
    this.spot.x = x + Math.cos(angle) * distance;
    this.spot.z = z + Math.sin(angle) * distance;
    return this.spot;
  }
}
