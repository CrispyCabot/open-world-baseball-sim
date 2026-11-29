import * as THREE from 'three';
import { audio } from '../../audio/audio.js';
import { DIVE_AIR } from '../../onFoot/leaps.js';
import { heard } from '../ballSounds.js';
import { PathSounds } from '../PathSounds.js';
import { PitchSounds } from '../PitchSounds.js';
import { bagPoint } from './diamond.js';
import type { FielderState } from './FielderState.js';
import type { PlayEvent } from './PlayEvent.js';
import type { PlayState } from './PlayState.js';
import type { RunnerState } from './RunnerState.js';

const STRIDE = 2.1;
const CLOSE_HOLD = 5;
const CLOSE_THROW = 18;
const CLOSE_CATCH = 0.6;
const CALL_AFTER = 0.25;
const bag = new THREE.Vector3();

/**
 * Turns a play being shown into sound by reading its state each frame: the pitch, the ball's bounces, catches, throws,
 * dives, the runners' strides and slides and the umpire's calls on the bases. It only reads, so a play sounds the same
 * however it is stepped and never plays out differently for being heard.
 */
export class PlaySounds {
  private state: PlayState | null = null;
  private heardEvents = 0;
  private readonly pitch = new PitchSounds();
  private readonly flight = new PathSounds();
  private readonly dives = new Map<string, number | null>();
  private readonly strides = new Map<RunnerState, number>();

  /** One frame of the play on screen, or null between plays. */
  hear(state: PlayState | null) {
    if (state !== this.state) {
      this.state = state;
      this.heardEvents = state?.events.length ?? 0;
      this.dives.clear();
      this.strides.clear();
      this.pitch.forget();
      this.flight.forget();
      for (const fielder of state?.fielders ?? []) this.dives.set(fielder.id, fielder.diveAt);
    }
    if (!state) return;
    this.ball(state);
    for (; this.heardEvents < state.events.length; this.heardEvents++) {
      const event = state.events[this.heardEvents];
      if (event) this.event(state, event);
    }
    for (const fielder of state.fielders) this.dive(state, fielder);
    if (state.contactAt !== null) for (const runner of state.runners) this.stride(state, runner);
  }

  private ball(state: PlayState) {
    const { ball } = state;
    if (ball.holder || !ball.kind) return;
    const since = state.clock - ball.startAt;
    if (ball.kind === 'pitch') this.pitch.follow(ball.path, ball.step, since);
    else this.flight.follow(ball.path, ball.step, since);
  }

  private event(state: PlayState, event: PlayEvent) {
    const fielder = event.fielder ? state.fielders.find((candidate) => candidate.id === event.fielder) : undefined;
    switch (event.kind) {
      case 'catch':
        if (fielder) audio.play(event.thrown ? 'baseball.glove.base' : 'baseball.glove', { at: heard(fielder.position) });
        return;
      case 'throw':
        if (fielder) audio.play('baseball.throw', { at: heard(fielder.position) });
        return;
      case 'out':
        this.onBag(state, event, 'baseball.ump.out', true);
        return;
      case 'safe':
      case 'score':
        if (this.close(state, event.base ?? 0)) this.onBag(state, event, 'baseball.ump.safe', false);
        return;
    }
  }

  /** The umpire's call at the bag, after a slide when a bot runner went in hard to second, third or home. */
  private onBag(state: PlayState, event: PlayEvent, call: string, out: boolean) {
    const base = event.base ?? 0;
    const at = heard(bagPoint(base % 4, bag));
    const runner = state.runners.find((candidate) => candidate.base === event.runner);
    const slid = runner && !runner.free && base >= 2 && !event.lane && !event.passed && (!out || this.close(state, base));
    if (slid) audio.play('baseball.slide', { at });
    audio.play(call, { at, delay: slid ? CALL_AFTER : 0.05 });
  }

  /** A bang-bang play: the ball held near the bag, on its way there in a throw, or just caught from one. */
  private close(state: PlayState, base: number): boolean {
    bagPoint(base % 4, bag);
    const { ball } = state;
    const holder = ball.holder ? state.fielders.find((candidate) => candidate.id === ball.holder) : undefined;
    if (holder) {
      const lastCatch = [...state.events].reverse().find((event) => event.kind === 'catch');
      if (lastCatch?.thrown && state.clock - lastCatch.at < CLOSE_CATCH) return true;
      return Math.hypot(holder.position.x - bag.x, holder.position.z - bag.z) < CLOSE_HOLD;
    }
    return ball.kind === 'thrown' && Math.hypot(ball.position.x - bag.x, ball.position.z - bag.z) < CLOSE_THROW;
  }

  /** A dive's landing, timed from take-off so it lands with the body. */
  private dive(state: PlayState, fielder: FielderState) {
    const last = this.dives.get(fielder.id);
    this.dives.set(fielder.id, fielder.diveAt);
    if (fielder.diveAt === null || fielder.diveAt === last) return;
    const delay = Math.max(0, DIVE_AIR - (state.clock - fielder.diveAt));
    audio.play('baseball.dive', { at: heard(fielder.position), delay });
  }

  /** A bot runner's feet on the dirt, a step every stride; the player's own feet are theirs to hear. */
  private stride(state: PlayState, runner: RunnerState) {
    if (runner.free || runner.out || runner.scored || state.clock < runner.startAt) return;
    const last = this.strides.get(runner);
    if (last === undefined || Math.abs(runner.along - last) >= STRIDE) {
      if (last !== undefined) audio.play('baseball.step', { at: heard(runner.position), volume: state.homeRun ? 0.6 : 1 });
      this.strides.set(runner, runner.along);
    }
  }
}
