import type * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { dirtAt, heard } from './ballSounds.js';
import { BACKSTOP_Z, fenceReach, foulPole } from './field.js';

const GROUND = 0.3;
const SOFTEST_BOUNCE = 0.8;
const HARD_BOUNCE = 12;
const WALL_SLACK = 0.5;
const POLE_REACH = 0.45;
const POLE_HEIGHT = 18;

/**
 * Listens along a ball's precomputed path as it is played out: a thud on grass or dirt at every bounce, a thump off the
 * outfield wall or the backstop, and a ring off a foul pole. Reads the path only, so it never changes the flight.
 */
export class PathSounds {
  private path: readonly THREE.Vector3[] | null = null;
  private heardTo = 0;
  private poles: THREE.Vector2[] = [];
  private poled = false;

  /** since is seconds from the path's start; a new path starts listening from its beginning. */
  follow(path: readonly THREE.Vector3[], step: number, since: number) {
    if (path !== this.path) {
      this.path = path;
      this.heardTo = 0;
      this.poles = [foulPole(-1), foulPole(1)];
      this.poled = false;
    }
    const upTo = Math.min(path.length - 2, Math.floor(since / step));
    for (let n = Math.max(1, this.heardTo + 1); n <= upTo; n++) this.listen(path, n, step);
    this.heardTo = Math.max(this.heardTo, upTo);
  }

  forget() {
    this.path = null;
  }

  private listen(path: readonly THREE.Vector3[], n: number, step: number) {
    const a = path[n - 1];
    const b = path[n];
    const c = path[n + 1];
    if (!a || !b || !c) return;
    const falling = (a.y - b.y) / step;
    if (b.y < GROUND && falling > SOFTEST_BOUNCE && c.y >= b.y - 1e-5) {
      const volume = Math.min(1, 0.25 + falling / HARD_BOUNCE);
      audio.play(dirtAt(b.x, b.z) ? 'baseball.ball.dirt' : 'baseball.ball.grass', { at: heard(b), volume });
    }
    const ra = Math.hypot(a.x, a.z);
    const rb = Math.hypot(b.x, b.z);
    const rc = Math.hypot(c.x, c.z);
    if (rb > fenceReach(b.x, b.z) - WALL_SLACK && rb > ra && rc < rb) {
      audio.play('baseball.ball.wall', { at: heard(b), volume: Math.min(1, 0.3 + (rb - ra) / step / 30) });
    }
    if (b.z < BACKSTOP_Z + 0.5 && a.z > b.z && c.z >= b.z) {
      audio.play('baseball.ball.wall', { at: heard(b), pitch: 1.35, volume: Math.min(1, 0.25 + (a.z - b.z) / step / 30) });
    }
    if (!this.poled && b.y < POLE_HEIGHT) {
      for (const pole of this.poles) {
        if (passes(pole, b, c) > POLE_REACH) continue;
        this.poled = true;
        audio.play('baseball.ball.pole', { at: heard(b) });
      }
    }
  }
}

/** The ground distance from a point to the segment from a to b. */
function passes(point: THREE.Vector2, a: THREE.Vector3, b: THREE.Vector3): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = dx * dx + dz * dz;
  const t = length > 1e-9 ? Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.z) * dz) / length)) : 0;
  return Math.hypot(point.x - (a.x + dx * t), point.y - (a.z + dz * t));
}
