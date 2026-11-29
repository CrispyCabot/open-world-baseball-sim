import type * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { heard, struckRecently } from './ballSounds.js';
import { PathSounds } from './PathSounds.js';
import { timeToReach } from './pitching.js';

/** Where the catcher's mitt takes a pitch, in field space along z; past it the ball is caught. */
export const MITT_Z = -0.75;
const FASTEST = 42;

/**
 * The pitch as it is played out: the arm's whoosh at release, a bounce if it is in the dirt, and the pop of the
 * catcher's mitt when it gets there unless the bat met it. Reads the path only.
 */
export class PitchSounds {
  private path: readonly THREE.Vector3[] | null = null;
  private popAt = Infinity;
  private popped = false;
  private readonly bounces = new PathSounds();

  /** since is seconds from release; mitt is the z where the catcher takes it. */
  follow(path: readonly THREE.Vector3[], step: number, since: number, mitt = MITT_Z) {
    if (path !== this.path) {
      this.path = path;
      this.popAt = timeToReach(path, mitt, step);
      this.popped = false;
      const release = path[0];
      if (release) audio.play('baseball.pitch', { at: heard(release) });
    }
    this.bounces.follow(path, step, Math.min(since, this.popAt));
    if (this.popped || since < this.popAt) return;
    this.popped = true;
    const index = Math.floor(this.popAt / step);
    const at = path[index];
    const next = path[index + 1];
    if (!at || struckRecently()) return;
    const speed = next ? at.distanceTo(next) / step : FASTEST;
    audio.play('baseball.mitt', { at: heard(at), volume: Math.min(1, 0.45 + 0.55 * (speed / FASTEST)) });
  }

  forget() {
    this.path = null;
    this.bounces.forget();
  }
}
