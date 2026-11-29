import { DEFAULT_DIFFICULTY, DEFAULT_PLAYER_STATS, type PlayerStats } from '@owbs/shared';
import * as THREE from 'three';
import type { PitcherController } from '../fielding/PitcherController.js';
import type { PitchPlan } from '../PitchPlan.js';
import type { PitchKind } from '../PitchSpec.js';
import { pitchSpreadFactor, throwSpeedFactor } from '../../stats/effects.js';
import { ZONE } from '../zone.js';
import { ARM, PITCHING_TUNING, tune } from './tuning.js';

const AIM_RATE = 0.0022;
const AIM_X = 0.9;
const AIM_Y: [number, number] = [0.1, 1.7];
const MIDDLE = new THREE.Vector2(0, (ZONE.bottom + ZONE.top) / 2);

function gaussian(): number {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

/**
 * The player on the mound: the pitch picked, the aim on the plate, and the delivery. Pressing knocks the aim off the
 * spot it was on; power rises and falls while held, and the aim has to be steered back before letting go or time runs out.
 */
export class PlayerPitcher implements PitcherController {
  difficulty = DEFAULT_DIFFICULTY;
  /** Strength speeds every pitch the same way it speeds a fielder's throw; Control keeps it nearer the aim. */
  stats: Readonly<PlayerStats> = DEFAULT_PLAYER_STATS;
  kind: PitchKind = 'fastball';
  readonly aim = MIDDLE.clone();
  /** The spot the aim was on when the button went down, while loading. */
  intended: THREE.Vector2 | null = null;
  private loading = 0;
  private awaitingPress = false;
  private released: PitchPlan | null = null;

  /** Power while loading, 0 to 1 and back down, over and over, or null. */
  get power(): number | null {
    if (!this.intended) return null;
    const cycle = (this.loading / tune(PITCHING_TUNING.charge, this.difficulty)) % 2;
    return cycle <= 1 ? cycle : 2 - cycle;
  }

  /** True once the meter has peaked and is on its way back down. */
  get powerFalling(): boolean {
    return this.intended !== null && (this.loading / tune(PITCHING_TUNING.charge, this.difficulty)) % 2 > 1;
  }

  /** Share of the time allowed that is left while loading, 1 to 0, or null. */
  get timeLeft(): number | null {
    if (!this.intended) return null;
    const allowed = tune(PITCHING_TUNING.charge, this.difficulty) + tune(PITCHING_TUNING.hold, this.difficulty);
    return Math.max(0, 1 - this.loading / allowed);
  }

  get loadingPitch(): boolean {
    return this.intended !== null;
  }

  /** Moves the aim over the plate; dx and dy are screen movement (right and down), and the camera looks from behind the mound. */
  steer(dx: number, dy: number) {
    this.aim.x = THREE.MathUtils.clamp(this.aim.x + dx * AIM_RATE, -AIM_X, AIM_X);
    this.aim.y = THREE.MathUtils.clamp(this.aim.y - dy * AIM_RATE, AIM_Y[0], AIM_Y[1]);
  }

  /** Drops any load and asks for a fresh press, as after leaving the mound. */
  reset(held: boolean) {
    this.intended = null;
    this.released = null;
    this.awaitingPress = held;
  }

  /** held is the pitch button; ready is true while the practice waits for the next pitch. */
  update(dt: number, held: boolean, ready: boolean) {
    if (!held) this.awaitingPress = false;
    if (!this.intended) {
      if (held && ready && !this.awaitingPress && !this.released) this.startLoad();
      return;
    }
    this.loading += dt;
    if ((this.timeLeft ?? 0) <= 0 || !held) this.release(held);
  }

  plan(): PitchPlan | null {
    const plan = this.released;
    this.released = null;
    return plan;
  }

  private startLoad() {
    this.intended = this.aim.clone();
    this.loading = 0;
    const angle = Math.random() * Math.PI * 2;
    const offset = tune(PITCHING_TUNING.offset, this.difficulty) * pitchSpreadFactor(this.stats.control);
    this.aim.x += Math.cos(angle) * offset;
    this.aim.y += Math.sin(angle) * offset;
    this.steer(0, 0);
  }

  private release(held: boolean) {
    const power = this.power ?? 0;
    const spread = tune(PITCHING_TUNING.scatter, this.difficulty) * (0.5 + 0.5 * power) * pitchSpreadFactor(this.stats.control);
    const target = this.aim.clone().add(new THREE.Vector2(gaussian() * spread, gaussian() * spread));
    target.y = Math.max(0.12, target.y);
    this.released = {
      kind: this.kind,
      fastball: THREE.MathUtils.lerp(ARM.slowest, ARM.fastest, power) * throwSpeedFactor(this.stats.strength),
      target,
      spin: THREE.MathUtils.lerp(ARM.spinAtNoPower, 1, power),
    };
    this.intended = null;
    this.awaitingPress = held;
  }
}
