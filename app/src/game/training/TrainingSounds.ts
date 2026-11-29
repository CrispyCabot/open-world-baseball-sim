import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { LoopHandle } from '../audio/LoopHandle.js';
import type { SoundPosition } from '../audio/SoundPosition.js';
import { toWorld } from '../ballpark/field.js';
import { BenchPress } from './BenchPress.js';
import { CageSwing } from './CageSwing.js';
import type { MiniGame } from './MiniGame.js';
import { Treadmill } from './Treadmill.js';
import type { TrainingSpot } from './TrainingSpot.js';

/** Past the plate by this share of the pitch, a ball nobody hit has reached the cage's net. */
const NET = 1.12;
const HIT = 0.1;

/** The stations' own sounds, cued from each set's state: the bench's plates, the treadmill's belt, and the cage's machine, bat and net. */
export class TrainingSounds {
  private game: MiniGame | null = null;
  private reps = 0;
  private lifting = false;
  private flight: number | null = null;
  private swung = false;
  private decided = false;
  private belt: LoopHandle | null = null;
  private readonly point = new THREE.Vector3();

  /** Once a frame at a station, with its set or null while resting between sets. */
  update(spot: TrainingSpot, game: MiniGame | null) {
    if (game !== this.game) {
      this.game = game;
      this.reps = 0;
      this.lifting = false;
      this.flight = null;
      this.swung = false;
      this.decided = false;
    }
    if (game instanceof Treadmill) {
      const at = this.at(spot.position);
      this.belt ??= audio.loop('city.training.belt', { at });
      this.belt.set({ at, pitch: 0.7 + game.pose * 0.06 });
    } else this.stop();
    if (game instanceof BenchPress) this.bench(spot, game);
    if (game instanceof CageSwing) this.cage(spot, game);
  }

  /** The bar goes back on its rack at the end of a bench set. */
  finished(spot: TrainingSpot) {
    if (spot.station === 'bench') audio.play('city.training.rack', { at: this.at(spot.position) });
  }

  stop() {
    this.belt?.stop();
    this.belt = null;
  }

  private bench(spot: TrainingSpot, game: BenchPress) {
    if (game.reps !== this.reps) {
      this.reps = game.reps;
      audio.play('city.training.press', { at: this.at(spot.position) });
    }
    if (this.lifting && !game.lifting) audio.play('city.training.clank', { at: this.at(spot.position), volume: 0.7 });
    this.lifting = game.lifting;
  }

  private cage(spot: TrainingSpot, game: CageSwing) {
    const { flight, quality } = game;
    if (flight !== null && this.flight === null) audio.play('city.cage.machine', { at: this.at(spot.prop) });
    if (game.pose > 0 && !this.swung) audio.play('city.cage.swing', { at: this.at(spot.position) });
    this.swung = game.pose > 0;
    if (quality === null) this.decided = false;
    else if (!this.decided) {
      this.decided = true;
      if (quality > HIT) audio.play('city.cage.crack', { at: this.at(spot.target), volume: 0.6 + 0.5 * quality, pitch: 0.92 + 0.16 * quality });
    }
    const hit = quality !== null && quality > HIT;
    if (flight !== null && this.flight !== null && this.flight < NET && flight >= NET && !hit) audio.play('city.cage.net', { at: this.at(spot.target) });
    this.flight = flight;
  }

  private at(local: THREE.Vector3): SoundPosition {
    const world = toWorld(local, this.point);
    return { x: world.x, z: world.z };
  }
}
