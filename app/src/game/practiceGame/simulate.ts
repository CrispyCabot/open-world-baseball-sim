import type { PlayerStats } from '@owbs/shared';
import { FieldingPlay, RUNNER_SPEED, newFielder } from '../ballpark/fielding/FieldingPlay.js';
import type { FielderController } from '../ballpark/fielding/FielderController.js';
import type { HitResult } from '../ballpark/HitResult.js';
import { runSpeedFactor } from '../stats/effects.js';
import type { BaseRunner } from './BaseRunner.js';
import { Defence } from './Defence.js';
import { GameFielderBot } from './GameFielderBot.js';
import type { GamePosition } from './GamePosition.js';
import { GameRunnerBot } from './GameRunnerBot.js';
import type { GameScore } from './GameScore.js';
import { GAME_POSITIONS } from './lineup.js';
import { readOutcome } from './outcome.js';
import type { PlayOutcome } from './PlayOutcome.js';
import { gameSpot } from './spots.js';

const FIRST_BASE_REACH = 1.1;
const SIM_STEP = 1 / 60;
export const MAX_PLAY = 30;

/** The batter and the runners on first to third as a play starts, by the base each starts on. */
export function castOf(score: GameScore): (BaseRunner | null)[] {
  return [score.batter, ...score.bases];
}

/**
 * A play set up from the score: the fielding team at their spots, played by bots except the player's position when
 * they control it, and the runners on base run by bots. The player's runner runs at their own Speed.
 */
export function setUpPlay(
  score: GameScore,
  defence: Defence,
  player: { position: GamePosition; controller: FielderController | null; stats: Readonly<PlayerStats>; runner: BaseRunner | null },
): FieldingPlay {
  const play = new FieldingPlay(score.onBase);
  for (const position of GAME_POSITIONS) {
    const spot = gameSpot(position);
    const heading = position === 'catcher' ? 0 : Math.atan2(-spot.x, -spot.z);
    const reach = position === 'firstBase' ? FIRST_BASE_REACH : undefined;
    const mine = player.controller !== null && position === player.position;
    play.addFielder(newFielder(position, spot, heading, reach, mine ? player.stats : undefined), mine && player.controller ? player.controller : new GameFielderBot(position, defence));
  }
  const outs = score.outs;
  play.driveRunners(() => new GameRunnerBot(outs));
  const cast = castOf(score);
  const { runner } = player;
  for (const state of play.state.runners) {
    const who = cast[state.base];
    if (runner && who && who.team === runner.team && who.slot === runner.slot) state.speed = RUNNER_SPEED * runSpeedFactor(player.stats.speed);
  }
  return play;
}

/** True once nothing more can happen: the ball is gone or dead, the third out is made, or the ball is held with nobody running. */
export function playOver(play: FieldingPlay, outsBefore: number): boolean {
  const { state } = play;
  if (state.contactAt === null) return false;
  if (state.homeRun) return true;
  if (state.hit === 'foul' && !state.caughtOnFly && state.landed) return true;
  if (outsBefore + state.outs >= 3) return true;
  return play.settled || state.clock - state.contactAt > MAX_PLAY;
}

/** Whether the fielder at a position did anything in the play: went for the ball, caught it or a throw, or threw. */
export function involved(play: FieldingPlay, defence: Defence, position: GamePosition): boolean {
  if (defence.firstChaser === position) return true;
  return play.state.events.some((event) => (event.kind === 'catch' || event.kind === 'throw') && event.fielder === position);
}

/** Plays a batted ball out with bots everywhere, as fast as it computes; also says whether a bot at the player's position had a part in it. */
export function simulateHit(
  score: GameScore,
  hit: HitResult,
  stats: Readonly<PlayerStats>,
  runner: BaseRunner | null,
  watch: GamePosition | null,
): { outcome: PlayOutcome; involved: boolean } {
  const defence = new Defence(null);
  const play = setUpPlay(score, defence, { position: watch ?? 'catcher', controller: null, stats, runner });
  play.hit(hit);
  while (!playOver(play, score.outs)) play.step(SIM_STEP);
  return { outcome: readOutcome(play.state, hit, score.outs), involved: watch !== null && involved(play, defence, watch) };
}
