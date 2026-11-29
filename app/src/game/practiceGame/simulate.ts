import type { PlayerStats } from '@owbs/shared';
import { SPRINT_SPEED } from '../Player.js';
import { FieldingPlay, RUNNER_SPEED, newFielder } from '../ballpark/fielding/FieldingPlay.js';
import type { FielderController } from '../ballpark/fielding/FielderController.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { RunnerController } from '../ballpark/fielding/RunnerController.js';
import type { RunnerState } from '../ballpark/fielding/RunnerState.js';
import type { HitResult } from '../ballpark/HitResult.js';
import { runSpeedFactor } from '../stats/effects.js';
import type { BaseRunner } from './BaseRunner.js';
import { offBag, outfield } from './bases.js';
import { Defence } from './Defence.js';
import { GameFielderBot } from './GameFielderBot.js';
import type { GameLineup } from './GameLineup.js';
import type { GamePosition } from './GamePosition.js';
import { GameRunnerBot } from './GameRunnerBot.js';
import type { GameScore } from './GameScore.js';
import { BATTING_ORDER, GAME_POSITIONS } from './lineup.js';
import { readOutcome } from './outcome.js';
import type { PlayOutcome } from './PlayOutcome.js';
import { gameSpot } from './spots.js';

const FIRST_BASE_REACH = 1.1;
const SIM_STEP = 1 / 60;
const YIELD_EVERY = 20;
export const MAX_PLAY = 30;

/** The batter and the runners on first to third as a play starts, by the base each starts on. */
export function castOf(score: GameScore): (BaseRunner | null)[] {
  return [score.batter, ...score.bases];
}

/** Both teams by their index in the score (0 away, 1 home), or null for a practice game's standard bots. */
export type Lineups = readonly [GameLineup | null, GameLineup | null] | null;

/**
 * A play set up from the score: the fielding team at their spots, played by bots except the player's position when
 * they control it, and the runners run by bots except the player's own when `running` is given, who is then a free
 * runner moved by the player's own walking and sprinting (the bots read them at their sprint). With lineups every
 * other fielder and runner plays to their own ratings.
 */
export function setUpPlay(
  score: GameScore,
  defence: Defence,
  player: { position: GamePosition; controller: FielderController | null; stats: Readonly<PlayerStats>; runner: BaseRunner | null; running?: RunnerController | null },
  lineups: Lineups = null,
): FieldingPlay {
  const play = new FieldingPlay(score.onBase);
  const fielding = lineups?.[score.fielding] ?? null;
  for (const position of GAME_POSITIONS) {
    const spot = gameSpot(position);
    const heading = position === 'catcher' ? 0 : Math.atan2(-spot.x, -spot.z);
    const reach = position === 'firstBase' ? FIRST_BASE_REACH : undefined;
    const mine = player.controller !== null && position === player.position;
    const rated = fielding?.players[position];
    const fielder = mine ? newFielder(position, spot, heading, reach, player.stats) : newFielder(position, spot, heading, reach, rated?.stats, rated?.range);
    play.addFielder(fielder, mine && player.controller ? player.controller : new GameFielderBot(position, defence));
  }
  const outs = score.outs;
  const cast = castOf(score);
  const { runner, running } = player;
  const mine = (state: RunnerState) => {
    const who = cast[state.base];
    return !!runner && !!who && who.team === runner.team && who.slot === runner.slot;
  };
  play.driveRunners((state) => (running && mine(state) ? running : new GameRunnerBot(outs)));
  const batting = lineups?.[score.batting] ?? null;
  for (const state of play.state.runners) {
    const who = cast[state.base];
    const rated = who && batting ? batting.players[BATTING_ORDER[who.slot] ?? 'catcher'] : undefined;
    if (running && mine(state)) {
      state.free = true;
      state.speed = SPRINT_SPEED * runSpeedFactor(player.stats.speed);
    } else if (mine(state)) state.speed = RUNNER_SPEED * runSpeedFactor(player.stats.speed);
    else if (rated) state.speed = RUNNER_SPEED * runSpeedFactor(rated.stats.speed);
  }
  return play;
}

/**
 * True once nothing more can happen: every runner has come round on a home run, the ball is dead, the third out is
 * made, or every runner is safe on a bag with the ball back in the infield.
 */
export function playOver(play: FieldingPlay, outsBefore: number): boolean {
  const { state } = play;
  if (state.contactAt === null) return false;
  if (state.homeRun) return play.settled;
  if (state.hit === 'foul' && !state.caughtOnFly && state.landed) return true;
  if (outsBefore + state.outs >= 3) return true;
  if (state.clock - state.contactAt > MAX_PLAY) return true;
  if (!play.settled) return false;
  const left = state.runners.filter((runner) => !runner.out && !runner.scored);
  if (left.length === 0) return true;
  return ballIn(state) && left.every((runner) => !offBag(runner));
}

/** The ball is held in the infield and nobody is in the middle of a throw. */
function ballIn(state: PlayState): boolean {
  const holder = state.ball.holder ? state.fielders.find((fielder) => fielder.id === state.ball.holder) : undefined;
  if (!holder || state.fielders.some((fielder) => fielder.throwing !== null)) return false;
  return !outfield(holder.position);
}

/** Whether the fielder at a position did anything in the play: went for the ball, caught it or a throw, or threw. */
export function involved(play: FieldingPlay, defence: Defence, position: GamePosition): boolean {
  if (defence.firstChaser === position) return true;
  return play.state.events.some((event) => (event.kind === 'catch' || event.kind === 'throw') && event.fielder === position);
}

/** Plays a batted ball out with bots everywhere, yielding every few steps so a long simulation can be spread over frames. */
export function* playOut(
  score: GameScore,
  hit: HitResult,
  stats: Readonly<PlayerStats>,
  runner: BaseRunner | null,
  watch: GamePosition | null,
  lineups: Lineups = null,
): Generator<void, { outcome: PlayOutcome; involved: boolean }> {
  const defence = new Defence(null);
  const play = setUpPlay(score, defence, { position: watch ?? 'catcher', controller: null, stats, runner }, lineups);
  play.hit(hit);
  for (let n = 1; !playOver(play, score.outs); n++) {
    play.step(SIM_STEP);
    if (n % YIELD_EVERY === 0) yield;
  }
  return { outcome: readOutcome(play.state, hit, score.outs), involved: watch !== null && involved(play, defence, watch) };
}

/** Plays a batted ball out with bots everywhere, as fast as it computes; also says whether a bot at the player's position had a part in it. */
export function simulateHit(
  score: GameScore,
  hit: HitResult,
  stats: Readonly<PlayerStats>,
  runner: BaseRunner | null,
  watch: GamePosition | null,
  lineups: Lineups = null,
): { outcome: PlayOutcome; involved: boolean } {
  const steps = playOut(score, hit, stats, runner, watch, lineups);
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}
