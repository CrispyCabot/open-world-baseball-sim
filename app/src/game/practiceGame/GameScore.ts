import type { BaseRunner } from './BaseRunner.js';
import type { PlayOutcome } from './PlayOutcome.js';

export const INNINGS = 3;
/** The player's team bats second, in the bottom of each inning. */
export const PLAYER_TEAM = 1;

export type PitchResult = 'ball' | 'strike' | 'foul' | 'hitByPitch';

/**
 * The state of a game: inning, count, outs, who is on base and the line score. A game level after the last inning
 * goes on into extra innings up to `lastInning`, then ends tied; the home team skips the bottom of the last inning
 * when it leads, and wins as soon as it goes ahead there.
 */
export class GameScore {
  inning = 1;
  top = true;
  outs = 0;
  balls = 0;
  strikes = 0;
  readonly bases: (BaseRunner | null)[] = [null, null, null];
  readonly runs = [0, 0];
  readonly hits = [0, 0];
  readonly innings: number[][] = [[0], []];
  /** Each team's next slot in its batting order. */
  readonly up = [0, 0];
  over = false;

  constructor(
    readonly scheduled = INNINGS,
    readonly lastInning = scheduled,
  ) {}

  get batting(): number {
    return this.top ? 0 : 1;
  }

  get fielding(): number {
    return 1 - this.batting;
  }

  get batter(): BaseRunner {
    return { team: this.batting, slot: this.up[this.batting] ?? 0 };
  }

  /** The bases with a runner, 1 to 3, as a play starts from them. */
  get onBase(): number[] {
    return [1, 2, 3].filter((base) => this.bases[base - 1]);
  }

  /** What one pitch that was not put in play did to the count, and whether it ended the batter's turn. */
  pitch(result: PitchResult): 'none' | 'walk' | 'strikeout' {
    if (result === 'hitByPitch') {
      this.walk();
      return 'walk';
    }
    if (result === 'ball') {
      this.balls++;
      if (this.balls < 4) return 'none';
      this.walk();
      return 'walk';
    }
    if (result === 'foul') {
      if (this.strikes < 2) this.strikes++;
      return 'none';
    }
    this.strikes++;
    if (this.strikes < 3) return 'none';
    this.nextBatter();
    this.addOuts(1);
    return 'strikeout';
  }

  /** A ball in play, as the play ended: runs, outs and where everyone stands. */
  play(outcome: PlayOutcome) {
    if (outcome.foul) {
      this.pitch('foul');
      return;
    }
    const batter = this.batter;
    const runners: (BaseRunner | null)[] = [batter, ...this.bases];
    this.bases.fill(null);
    for (const [start, end] of outcome.ends.entries()) {
      const runner = runners[start];
      if (runner && end >= 1 && end <= 3) this.bases[end - 1] = runner;
    }
    if (outcome.hit) this.hits[this.batting] = (this.hits[this.batting] ?? 0) + 1;
    this.score(outcome.runs);
    this.nextBatter();
    this.addOuts(outcome.outs);
  }

  private walk() {
    const batter = this.batter;
    let runs = 0;
    if (this.bases[0]) {
      if (this.bases[1]) {
        if (this.bases[2]) runs++;
        this.bases[2] = this.bases[1];
      }
      this.bases[1] = this.bases[0];
    }
    this.bases[0] = batter;
    this.score(runs);
    this.nextBatter();
  }

  private score(runs: number) {
    if (runs <= 0) return;
    const team = this.batting;
    this.runs[team] = (this.runs[team] ?? 0) + runs;
    const line = this.innings[team];
    if (line) line[this.inning - 1] = (line[this.inning - 1] ?? 0) + runs;
    if (!this.top && this.inning >= this.scheduled && (this.runs[1] ?? 0) > (this.runs[0] ?? 0)) this.over = true;
  }

  private nextBatter() {
    const team = this.batting;
    this.up[team] = ((this.up[team] ?? 0) + 1) % 9;
    this.balls = 0;
    this.strikes = 0;
  }

  private addOuts(outs: number) {
    this.outs += outs;
    if (this.outs < 3 || this.over) return;
    this.outs = 0;
    this.balls = 0;
    this.strikes = 0;
    this.bases.fill(null);
    if (this.top) {
      if (this.inning >= this.scheduled && (this.runs[1] ?? 0) > (this.runs[0] ?? 0)) {
        this.over = true;
        return;
      }
      this.top = false;
      this.innings[1]?.push(0);
      return;
    }
    if (this.inning >= this.lastInning || (this.inning >= this.scheduled && this.runs[0] !== this.runs[1])) {
      this.over = true;
      return;
    }
    this.inning++;
    this.top = true;
    this.innings[0]?.push(0);
  }

  /** The result in words, from the player's team's side. */
  get finalLine(): string {
    const [away = 0, home = 0] = this.runs;
    const mine = PLAYER_TEAM === 1 ? home : away;
    const theirs = PLAYER_TEAM === 1 ? away : home;
    const verdict = mine > theirs ? 'You win' : mine < theirs ? 'You lose' : 'A tie';
    return `${verdict}, ${mine} to ${theirs}`;
  }
}
