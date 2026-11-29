import { DAY_SECONDS, type ClockState } from '@owbs/shared';
import type { ClockListener } from './ClockListener.js';

/** A game day lasts 24 real minutes at 1x, so a game hour is a real minute. */
export const REAL_SECONDS_PER_DAY = 24 * 60;
export const GAME_SECONDS_PER_SECOND = DAY_SECONDS / REAL_SECONDS_PER_DAY;
export const MIN_TIME_SCALE = 1;
export const MAX_TIME_SCALE = 100;
export const SUNRISE = 6 * 3600;
export const SUNSET = 18 * 3600;
/** Where the Day toggle jumps to: the sun just clear of the horizon. */
export const DAYBREAK = 6.5 * 3600;
/** Where the Night toggle jumps to: the sky is dark and the city lit. */
export const NIGHTFALL = 19 * 3600;
export const START_TIME = 8 * 3600;

/**
 * The one game clock. Only the clock, and the owned stores that trade on it, are sped up by the time scale; physics and practice timers keep real time.
 * Anything that needs game time reads it here or listens for ticks.
 */
export class GameClock {
  secondsOfDay = START_TIME;
  day = 0;
  automatic = true;
  private speed = MIN_TIME_SCALE;
  private readonly listeners: ClockListener[] = [];

  get scale(): number {
    return this.speed;
  }

  set scale(value: number) {
    this.speed = Math.min(MAX_TIME_SCALE, Math.max(MIN_TIME_SCALE, Math.round(value)));
  }

  get hours(): number {
    return this.secondsOfDay / 3600;
  }

  /** Game seconds since the first day's midnight, for timers that run across days. */
  get elapsed(): number {
    return this.day * DAY_SECONDS + this.secondsOfDay;
  }

  /** Runs the clock on by one real frame and tells every listener; returns the game seconds that passed. */
  advance(realDt: number): number {
    const gameDt = this.automatic ? realDt * GAME_SECONDS_PER_SECOND * this.speed : 0;
    if (gameDt > 0) this.forward(gameDt);
    for (const listener of this.listeners) listener(gameDt, this);
    return gameDt;
  }

  /** Jumps forward to a time of day, into the next day when it has already passed today. */
  jumpTo(secondsOfDay: number) {
    const target = ((secondsOfDay % DAY_SECONDS) + DAY_SECONDS) % DAY_SECONDS;
    if (target < this.secondsOfDay) this.day++;
    this.secondsOfDay = target;
  }

  listen(listener: ClockListener): () => void {
    this.listeners.push(listener);
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index >= 0) this.listeners.splice(index, 1);
    };
  }

  state(): ClockState {
    return { secondsOfDay: Math.round(this.secondsOfDay), day: this.day, automatic: this.automatic };
  }

  restore(state: ClockState) {
    this.secondsOfDay = state.secondsOfDay % DAY_SECONDS;
    this.day = state.day;
    this.automatic = state.automatic;
  }

  private forward(gameDt: number) {
    this.secondsOfDay += gameDt;
    while (this.secondsOfDay >= DAY_SECONDS) {
      this.secondsOfDay -= DAY_SECONDS;
      this.day++;
    }
  }
}
