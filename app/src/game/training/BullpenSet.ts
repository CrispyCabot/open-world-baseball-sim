import type { PlayerStats } from '@owbs/shared';
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { Pitch } from '../ballpark/Pitch.js';
import type { PitchPlan } from '../ballpark/PitchPlan.js';
import { PITCH_STEP, pathAt, throwPitch, timeToReach } from '../ballpark/pitching.js';
import { PlayerPitcher } from '../ballpark/pitching/PlayerPitcher.js';
import { PITCH_MENU } from '../ballpark/pitching/tuning.js';
import { BULLPEN_CATCH_Z, BULLPEN_RELEASE } from './bullpenLayout.js';
import { difficultyLabel, trainingKnob, type TrainingKnob } from './difficulty.js';
import type { MiniGame } from './MiniGame.js';
import type { MiniGameHud } from './MiniGameHud.js';

type Phase = 'set' | 'delivery' | 'flight' | 'result';

const PITCHES = 8;
const LOAD_POSE_TIME = 0.4;
const DELIVERY_TIME = 0.3;
const RELEASE_POSE = 0.72;
const RESULT_TIME = 1.1;
const MPH = 2.23694;
/** Metres round the glove that count as hitting the spot, and how much further a pitch can miss and still score. */
const GLOVE: TrainingKnob = [0.15, 0.1, 0.05];
const MISS: TrainingKnob = [0.55, 0.45, 0.3];
/** The pitching practice's 1 to 100 difficulty the delivery runs at: charge speed, aim knock and scatter. */
const DELIVERY: TrainingKnob = [8, 25, 75];
const BALL = 0.037;
/** The panel shows the plate from 0.9 m either side and from the ground to 1.8 m up. */
const PANEL_HALF = 0.9;
const PANEL_MIDDLE = 0.9;
const FULL_POWER: [number, number] = [0.8, 1];

/**
 * Eight pitches to a bot catcher on a regulation 60.5 ft bullpen mound, with the pitching practice's own controls:
 * the catcher calls a pitch and holds the glove up, pressing knocks the aim off, the aim is steered back while
 * power cycles and letting go throws. Each pitch scores by how near the glove it crosses, a little more at full
 * power. level is the Control being trained, which sets how hard the set is on the shared training curve.
 */
export class BullpenSet implements MiniGame {
  private readonly pitcher = new PlayerPitcher();
  private phase: Phase = 'set';
  private clock = 0;
  private phaseAt = 0;
  private loadAt = 0;
  private count = 0;
  private total = 0;
  private power = 0;
  private plan: PitchPlan | null = null;
  private pitch: Pitch | null = null;
  private catchAt = 0;
  private feedback = '';
  private label = '';
  private readonly glove = new THREE.Vector2();
  private readonly crossed = new THREE.Vector3();
  /** The ball in the plate's own frame while it flies (the plate at the origin, the rubber up +Z), else null. */
  readonly ball = new THREE.Vector3();
  ballFlying = false;
  private readonly gloveSize: number;
  private readonly miss: number;

  constructor(
    stats: Readonly<PlayerStats>,
    private readonly level: number,
    held: boolean,
  ) {
    this.gloveSize = trainingKnob(GLOVE, level);
    this.miss = trainingKnob(MISS, level);
    this.pitcher.stats = stats;
    this.pitcher.difficulty = trainingKnob(DELIVERY, level);
    this.pitcher.reset(held);
    this.call();
  }

  get done(): boolean {
    return this.count >= PITCHES;
  }

  get score(): number {
    return this.total / PITCHES;
  }

  /** True while the ball is still in the pitching hand. */
  get inHand(): boolean {
    return this.phase === 'set' || this.phase === 'delivery';
  }

  get pose(): number {
    const since = this.clock - this.phaseAt;
    if (this.phase === 'set') return this.pitcher.loadingPitch ? 0.5 * Math.min(1, (this.clock - this.loadAt) / LOAD_POSE_TIME) : -1;
    if (this.phase === 'delivery') return Math.min(1, 0.55 + (0.45 * since) / DELIVERY_TIME);
    if (this.phase === 'flight') return since < 0.5 ? 1 : -1;
    return -1;
  }

  private call() {
    const pick = PITCH_MENU[Math.floor(Math.random() * PITCH_MENU.length)] ?? PITCH_MENU[0];
    if (!pick) return;
    this.pitcher.kind = pick.kind;
    this.glove.set(THREE.MathUtils.lerp(-0.2, 0.2, Math.random()), THREE.MathUtils.lerp(0.5, 1.05, Math.random()));
    const side = this.glove.x > 0.07 ? ' right' : this.glove.x < -0.07 ? ' left' : '';
    const height = this.glove.y > 0.88 ? 'up' : this.glove.y < 0.67 ? 'down' : 'middle';
    this.label = `${pick.label}, ${height}${side}`;
  }

  private enter(phase: Phase) {
    this.phase = phase;
    this.phaseAt = this.clock;
  }

  update(dt: number, _press: boolean, aimX: number, aimY: number, held: boolean) {
    if (this.done) return;
    this.clock += dt;
    const since = this.clock - this.phaseAt;
    if (this.phase === 'set') {
      this.pitcher.steer(aimX, aimY);
      const wasLoading = this.pitcher.loadingPitch;
      this.power = this.pitcher.power ?? this.power;
      this.pitcher.update(dt, held, true);
      if (this.pitcher.loadingPitch && !wasLoading) this.loadAt = this.clock;
      const plan = this.pitcher.plan();
      if (plan) {
        this.plan = plan;
        this.enter('delivery');
      }
      return;
    }
    if (this.phase === 'delivery') {
      if (0.55 + (0.45 * since) / DELIVERY_TIME >= RELEASE_POSE) this.release();
      return;
    }
    if (this.phase === 'flight') {
      const pitch = this.pitch;
      if (pitch) pathAt(pitch.path, Math.min(since, this.catchAt), PITCH_STEP, this.ball);
      if (since >= this.catchAt + 0.1) this.judge();
      return;
    }
    this.ballFlying = since < 0.5 && this.ballFlying;
    if (since >= RESULT_TIME) this.next();
  }

  private release() {
    const plan = this.plan;
    if (!plan) return;
    this.plan = null;
    const pitch = throwPitch(plan.kind, plan.fastball, BULLPEN_RELEASE, plan.target, plan.spin);
    this.pitch = pitch;
    const caught = timeToReach(pitch.path, BULLPEN_CATCH_Z, PITCH_STEP);
    this.catchAt = Number.isFinite(caught) ? caught : (pitch.path.length - 1) * PITCH_STEP;
    audio.play('baseball.pitch');
    audio.play('baseball.mitt', { delay: this.catchAt, volume: 0.7 });
    this.ball.copy(BULLPEN_RELEASE);
    this.ballFlying = true;
    this.enter('flight');
  }

  private judge() {
    const pitch = this.pitch;
    if (!pitch) return;
    if (Number.isFinite(pitch.crossAt)) pathAt(pitch.path, pitch.crossAt, PITCH_STEP, this.crossed);
    else this.crossed.copy(pitch.marker);
    const off = Math.hypot(this.crossed.x - this.glove.x, this.crossed.y - this.glove.y);
    const accuracy = off <= this.gloveSize ? 1 : Math.max(0, 1 - (off - this.gloveSize) / this.miss);
    const quality = accuracy * (0.75 + 0.25 * this.power);
    this.total += quality;
    const verdict = pitch.inDirt ? 'In the dirt' : quality > 0.85 ? 'Right on the glove!' : quality > 0.5 ? 'Close to the spot' : quality > 0.15 ? 'Missed the spot' : 'Way off';
    this.feedback = `${Math.round(pitch.speed * MPH)} mph. ${verdict}`;
    this.enter('result');
  }

  private next() {
    this.count++;
    this.pitch = null;
    this.ballFlying = false;
    if (this.done) return;
    this.call();
    this.enter('set');
  }

  hud(): MiniGameHud {
    const timeLeft = this.pitcher.timeLeft;
    const aim = this.pitcher.aim;
    const toPanel = (value: number, middle: number) => (value - middle) / PANEL_HALF;
    return {
      hint: 'Aim at the glove, hold to start the delivery, steer back onto it as power builds and let go near full power.',
      level: difficultyLabel(this.level),
      progress: `Pitch ${Math.min(PITCHES, this.count + 1)} of ${PITCHES}: ${this.label}`,
      feedback: this.feedback,
      meter: { vertical: false, value: this.pitcher.power ?? (this.phase === 'set' ? 0 : this.power), band: FULL_POWER },
      target: {
        x: toPanel(this.glove.x, 0),
        y: toPanel(this.glove.y, PANEL_MIDDLE),
        radius: this.gloveSize / PANEL_HALF,
        ring: timeLeft === null ? 0 : (this.gloveSize / PANEL_HALF) * (1 + 3 * timeLeft),
        aimX: toPanel(this.phase === 'result' ? this.crossed.x : aim.x, 0),
        aimY: toPanel(this.phase === 'result' ? this.crossed.y : aim.y, PANEL_MIDDLE),
        aimRadius: (BALL * 1.6) / PANEL_HALF,
      },
    };
  }
}
