import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { SwingSnapshot } from '../batting/SwingSnapshot.js';
import { nextSwingId } from '../batting/swingId.js';
import { difficultyLabel, trainingKnob, type TrainingKnob } from './difficulty.js';
import type { MiniGame } from './MiniGame.js';
import type { MiniGameHud } from './MiniGameHud.js';

const PITCHES = 8;
const BETWEEN = 0.9;
/** Seconds from the machine to the plate on the first pitch and the last. */
const FIRST_TRAVEL: TrainingKnob = [1.5, 1.2, 0.75];
const LAST_TRAVEL: TrainingKnob = [1.1, 0.9, 0.5];
const LATE = 0.25;
const PERFECT = 0.03;
/** Seconds off the ring closing at which a swing's timing counts for nothing. */
const TIMING: TrainingKnob = [0.24, 0.2, 0.15];
/** How far from the ball the bat starts each pitch, in the zone's half widths; always at least clear of the ball. */
const START_OFF: TrainingKnob = [0.35, 0.7, 1.5];
const CLEAR = 0.08;
const BALL = 0.11;
const AIM_RATE = 0.004;
const SWING_TIME = 0.3;
const FRAME = { left: -1, right: 1, bottom: -1, top: 1 };
const ROUND_BAT = 24;
const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * A pitching machine feeds a ball to a spot and the bat starts off to one side: move it onto the ball and click as
 * the closing ring meets it. Contact quality is timing times aim; a bigger bat (more Contact) forgives more on aim.
 */
export class CageSwing implements MiniGame {
  private clock = 0;
  private pitch = 0;
  private startAt = BETWEEN;
  private readonly spot = new THREE.Vector2();
  private readonly aim = new THREE.Vector2();
  private swungAt: number | null = null;
  private total = 0;
  private feedback = '';
  private resolved = false;
  /** How the last swing went, 0 to 1, so the ball can fly off the bat; null before it is decided. */
  quality: number | null = null;
  /** The last swing, for the snapshot panel. */
  swing: SwingSnapshot | null = null;
  private readonly first: number;
  private readonly last: number;
  private readonly timing: number;
  private readonly startOff: number;

  /** level is the Contact being trained, which sets how hard the set is; a bigger bat still forgives more on aim. */
  constructor(
    private readonly batRadius: number,
    private readonly level: number,
  ) {
    this.first = trainingKnob(FIRST_TRAVEL, level);
    this.last = trainingKnob(LAST_TRAVEL, level);
    this.timing = trainingKnob(TIMING, level);
    this.startOff = Math.max(trainingKnob(START_OFF, level), batRadius + BALL + CLEAR);
    this.newSpot();
  }

  get done(): boolean {
    return this.pitch >= PITCHES;
  }

  get score(): number {
    return this.total / PITCHES;
  }

  get pose(): number {
    return this.swungAt === null ? 0 : Math.min(1, (this.clock - this.swungAt) / SWING_TIME);
  }

  private get travel(): number {
    return THREE.MathUtils.lerp(this.first, this.last, this.pitch / (PITCHES - 1));
  }

  /** How far the current pitch is from the machine to the plate, 0 to 1 and on past it; null between pitches. */
  get flight(): number | null {
    const t = this.clock - this.startAt;
    return t < 0 || this.done ? null : t / this.travel;
  }

  private newSpot() {
    this.spot.set(THREE.MathUtils.lerp(-0.6, 0.6, Math.random()), THREE.MathUtils.lerp(-0.6, 0.6, Math.random()));
    const turn = Math.random() * Math.PI * 2;
    let best = { angle: turn, room: -1 };
    for (let i = 0; i < 16 && best.room < this.startOff; i++) {
      const angle = turn + (i * Math.PI) / 8;
      const room = roomAlong(this.spot, Math.cos(angle), Math.sin(angle));
      if (room > best.room) best = { angle, room };
    }
    const off = Math.min(this.startOff, best.room);
    this.aim.set(this.spot.x + Math.cos(best.angle) * off, this.spot.y + Math.sin(best.angle) * off);
  }

  update(dt: number, press: boolean, aimX: number, aimY: number) {
    if (this.done) return;
    this.clock += dt;
    const t = this.clock - this.startAt;
    if (t < 0) return;
    this.aim.x = THREE.MathUtils.clamp(this.aim.x + aimX * AIM_RATE, -1, 1);
    this.aim.y = THREE.MathUtils.clamp(this.aim.y - aimY * AIM_RATE, -1, 1);
    if (press && this.swungAt === null) {
      this.swungAt = this.clock;
      this.decide(Math.abs(t - this.travel));
      this.hear(Math.max(0, this.travel - t));
      this.snap(t - this.travel);
    }
    if (!this.resolved && t > this.travel + LATE) this.decide(Infinity);
    if (this.resolved && t > this.travel + LATE + 0.4) this.next();
  }

  private decide(timingOff: number) {
    if (this.resolved) return;
    this.resolved = true;
    const timing = Math.max(0, 1 - timingOff / this.timing);
    const off = this.aim.distanceTo(this.spot);
    const reach = this.batRadius + BALL;
    const aim = off <= reach ? 1 - (0.4 * off) / reach : Math.max(0, 1 - (off - reach) / reach);
    const quality = this.swungAt === null ? 0 : timing * aim;
    this.quality = quality;
    this.total += quality;
    this.feedback =
      this.swungAt === null ? 'Taken' : quality > 0.75 ? 'Barrelled!' : quality > 0.4 ? 'Solid contact' : quality > 0.1 ? 'Foul tip' : 'Swing and a miss';
  }

  /** The swing now and, as the ball gets there, the bat meeting it by how well it was barrelled. */
  private hear(arrives: number) {
    audio.play('baseball.swing');
    const quality = this.quality ?? 0;
    const sound = quality > 0.75 ? 'baseball.bat.barrel' : quality > 0.4 ? 'baseball.bat.crack' : quality > 0.1 ? 'baseball.bat.tip' : null;
    if (sound) audio.play(sound, { delay: arrives + 0.02, volume: 0.8 });
  }

  private snap(timing: number) {
    const { aim, batRadius } = this;
    this.swing = {
      id: nextSwingId(),
      frame: FRAME,
      zone: null,
      ball: [round(this.spot.x), round(this.spot.y)],
      ballRadius: BALL,
      sweetSpot: [round(aim.x), round(aim.y)],
      barrel: Array.from({ length: ROUND_BAT }, (_, n): [number, number] => {
        const angle = (n / ROUND_BAT) * Math.PI * 2;
        return [round(aim.x + batRadius * Math.cos(angle)), round(aim.y + batRadius * Math.sin(angle))];
      }),
      handle: [],
      power: null,
      timing: round(timing),
      window: this.timing,
      perfect: PERFECT,
      contact: (this.quality ?? 0) > 0.1,
    };
  }

  private next() {
    this.pitch++;
    this.startAt = this.clock + BETWEEN;
    this.swungAt = null;
    this.resolved = false;
    this.quality = null;
    this.newSpot();
  }

  hud(): MiniGameHud {
    const t = this.clock - this.startAt;
    const closing = t < 0 ? 1 : THREE.MathUtils.clamp(1 - t / this.travel, 0, 1);
    return {
      hint: 'Move the bat onto the ball and click as the ring closes.',
      level: difficultyLabel(this.level),
      progress: `Pitch ${Math.min(PITCHES, this.pitch + 1)} of ${PITCHES}`,
      feedback: this.feedback,
      meter: null,
      target: {
        x: this.spot.x,
        y: this.spot.y,
        radius: BALL,
        ring: t < 0 ? 0 : BALL * (1 + 3 * closing),
        aimX: this.aim.x,
        aimY: this.aim.y,
        aimRadius: this.batRadius,
      },
    };
  }
}

/** How far a point can go from spot in this direction before leaving the -1..1 zone. */
function roomAlong(spot: THREE.Vector2, dx: number, dy: number): number {
  const along = (from: number, d: number) => (Math.abs(d) < 1e-6 ? Infinity : ((d > 0 ? 1 : -1) - from) / d);
  return Math.min(along(spot.x, dx), along(spot.y, dy));
}
