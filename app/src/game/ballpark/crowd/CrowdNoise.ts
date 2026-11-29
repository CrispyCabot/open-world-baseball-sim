import { MAX_MOMENTUM } from '@owbs/shared';
import { audio } from '../../audio/audio.js';
import type { LoopHandle } from '../../audio/LoopHandle.js';
import type { PracticeGameHud } from '../../practiceGame/PracticeGameHud.js';
import { heard } from '../ballSounds.js';
import type { CrowdSpot } from './CrowdSpot.js';
import type { Scoreline } from './Scoreline.js';

/** A crowd this big or more roars at full size: every seat in the Space Leagues park. */
const FULL_HOUSE = 7500;
const PARK_MIDDLE = { x: 0, z: 25 };
const DROWNED = 1.5;
/** How long `baseball.organ.inning` plays, so the walk-up riff waits for it. */
const INNING_RIFF = 1.3;
const VENDOR_GAP: [number, number] = [7, 16];

const REACTIONS = { cheer: 'baseball.crowd.cheer', groan: 'baseball.crowd.groan', roar: 'baseball.crowd.roar' } as const;

function sizeOf(attendance: number): number {
  return attendance > 0 ? Math.min(1, Math.log10(1 + attendance) / Math.log10(1 + FULL_HOUSE)) : 0;
}

/**
 * The stands as heard: a murmur that grows into a roar with the number of fans in, reactions to the game, the organ,
 * the scoreboard horn and the vendors calling. Fed by the crowd every frame and by the games as they are played.
 */
export class CrowdNoise {
  private bed: LoopHandle | null = null;
  private size = 0;
  private clock = 0;
  private lastReaction = -Infinity;
  private lastWeight = 0;
  private nextVendor = 0;
  private organUntil = 0;
  private last: Scoreline | null = null;

  /** How big the crowd sounds, 0 for an empty park to 1 for a full house. */
  get level(): number {
    return this.size;
  }

  update(dt: number, attendance: number, momentum: number, vendors: readonly CrowdSpot[], selling: boolean) {
    this.clock += dt;
    this.size = sizeOf(attendance);
    if (this.size <= 0) {
      this.bed?.stop(1.5);
      this.bed = null;
      return;
    }
    if (!this.bed?.alive) this.bed = audio.loop('baseball.crowd', { at: heard(PARK_MIDDLE), volume: 0 });
    const excitement = Math.max(-1, Math.min(1, momentum / MAX_MOMENTUM));
    this.bed.set({ volume: 0.3 + 0.7 * this.size, pitch: 0.8 + 0.35 * this.size + 0.08 * excitement, at: heard(PARK_MIDDLE) });
    this.callVendor(vendors, selling);
  }

  private callVendor(vendors: readonly CrowdSpot[], selling: boolean) {
    if (!selling || vendors.length === 0 || this.clock < this.nextVendor) return;
    const [least, most] = VENDOR_GAP;
    this.nextVendor = this.clock + least + Math.random() * (most - least);
    const spot = vendors[Math.floor(Math.random() * vendors.length)];
    if (spot) audio.play('baseball.vendor', { at: heard(spot), pitch: 0.9 + Math.random() * 0.25 });
  }

  /** The crowd reacts, louder the more fans are in; a smaller reaction right after a bigger one is lost in it. */
  react(kind: keyof typeof REACTIONS, strength = 1) {
    if (this.size <= 0) return;
    const weight = (kind === 'roar' ? 2 : 1) * strength;
    if (this.clock - this.lastReaction < DROWNED && weight <= this.lastWeight) return;
    this.lastReaction = this.clock;
    this.lastWeight = weight;
    audio.play(REACTIONS[kind], { at: heard(PARK_MIDDLE), volume: Math.min(1, strength) * (0.35 + 0.65 * this.size) });
  }

  /** Follows the game on the scoreboard: the organ at the first pitch and between halves, cheers and groans on runs and hits, the horn at the end. */
  follow(game: PracticeGameHud | null, attendance: number) {
    this.size = sizeOf(attendance);
    const last = this.last;
    const now: Scoreline | null = game
      ? { inning: game.inning, top: game.top, runs: [game.away.runs, game.home.runs], hits: [game.away.hits, game.home.hits], final: game.final !== null }
      : null;
    this.last = now;
    if (!now) return;
    const middle = heard(PARK_MIDDLE);
    if (!last) {
      if (now.final) return;
      audio.play('baseball.organ.start', { at: middle });
      this.react('cheer', 0.6);
      return;
    }
    if (now.final && !last.final) {
      audio.play('baseball.horn', { at: middle });
      const [away, home] = now.runs;
      this.react(home > away ? 'roar' : home < away ? 'groan' : 'cheer', home === away ? 0.5 : 1);
      return;
    }
    if (now.final) return;
    if (now.runs[1] > last.runs[1]) this.react('cheer', 1);
    else if (now.runs[0] > last.runs[0]) this.react('groan', 0.7);
    else if (now.hits[1] > last.hits[1]) this.react('cheer', 0.55);
    if (now.inning !== last.inning || now.top !== last.top) {
      audio.play('baseball.organ.inning', { at: middle, delay: 0.8 });
      this.organUntil = this.clock + 0.8 + INNING_RIFF;
    }
  }

  /** The organ calls the player up to bat, after the between-halves riff if that is still playing, and the fans cheer. */
  walkUp() {
    audio.play('baseball.organ.up', { at: heard(PARK_MIDDLE), delay: Math.max(0, this.organUntil - this.clock) });
    this.react('cheer', 0.45);
  }
}

/** The one crowd the ballpark has. */
export const crowdNoise = new CrowdNoise();
