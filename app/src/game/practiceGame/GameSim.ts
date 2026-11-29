import { DEFAULT_PLAYER_STATS } from '@owbs/shared';
import { planPitch } from '../ballpark/difficulty.js';
import { flyBall } from '../ballpark/flight.js';
import { crossing, pitchFromMound } from '../ballpark/pitching.js';
import { BatterBot } from '../ballpark/pitching/BatterBot.js';
import type { GameLineup } from './GameLineup.js';
import type { GameScore } from './GameScore.js';
import { judgePitch } from './judgePitch.js';
import { BATTING_ORDER } from './lineup.js';
import type { LineupPlayer } from './LineupPlayer.js';
import { playOut } from './simulate.js';

const MAX_PITCHES = 40;

/** The player of a lineup batting in a slot. */
export function batterOf(lineup: GameLineup, slot: number): LineupPlayer {
  return lineup.players[BATTING_ORDER[slot] ?? 'catcher'];
}

/**
 * Plays a game between two rated teams to the end with bots everywhere, through the same pitches, swings and plays
 * as a live game, from wherever the score stands. It yields after every pitch and every few steps of a play, so a
 * caller can spread it over frames.
 */
export function* simulateGame(score: GameScore, lineups: readonly [GameLineup, GameLineup]): Generator<void, void> {
  const bot = new BatterBot();
  while (!score.over) {
    const batting = score.top ? lineups[0] : lineups[1];
    const fielding = score.top ? lineups[1] : lineups[0];
    const batter = batterOf(batting, score.batter.slot);
    const pitcher = fielding.players.pitcher;
    bot.difficulty = batter.batting;
    bot.strength = batter.power;
    bot.meet();
    for (let n = 0; n < MAX_PITCHES; n++) {
      const plan = planPitch(pitcher.pitching);
      const pitch = pitchFromMound(plan.kind, plan.fastball, plan.target, plan.spin);
      const decision = bot.swing(score, pitch);
      yield;
      if (decision.batted) {
        const hit = flyBall(crossing(pitch).ball, decision.batted.velocity, decision.batted.spin);
        const { outcome } = yield* playOut(score, hit, DEFAULT_PLAYER_STATS, null, null, lineups);
        score.play(outcome);
        if (outcome.foul) continue;
        break;
      }
      if (score.pitch(judgePitch(pitch, decision.swing)) !== 'none') break;
    }
  }
}
