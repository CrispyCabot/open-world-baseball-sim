import { feet } from '../ballpark/field.js';
import type { PlayEvent } from '../ballpark/fielding/PlayEvent.js';
import type { PlayState } from '../ballpark/fielding/PlayState.js';
import type { HitResult } from '../ballpark/HitResult.js';
import { FIELDER_NAMES, isGamePosition } from './lineup.js';
import type { PlayOutcome } from './PlayOutcome.js';

const BASE_NAMES = ['home', 'first', 'second', 'third', 'home'];
const RUNNER_NAMES = ['Batter', 'Runner from first', 'Runner from second', 'Runner from third'];
const HITS = ['', 'Single', 'Double', 'Triple', 'Inside-the-park home run'];

/** A force out: the runner put out by the ball beating them to the bag, not by a tag or their own running. */
function forced(event: PlayEvent): boolean {
  return !event.tag && !event.doubledOff && !event.lane && !event.passed;
}

function name(id: string | undefined): string {
  return isGamePosition(id) ? FIELDER_NAMES[id] : 'the fielder';
}

function airOut(hit: HitResult | null): string {
  if (!hit) return 'Caught';
  if (hit.launch > 50) return 'Pop out';
  if (hit.kind === 'foul') return 'Foul out';
  return hit.kind === 'fly' || hit.kind === 'homeRun' ? 'Fly out' : 'Line out';
}

/** Runs that count when the play also made the inning's third out: those scored before it, and none at all when it was a force or the batter out before first. */
function countedRuns(state: PlayState, outsBefore: number): number {
  const outs = state.events.filter((event) => event.kind === 'out');
  const third = outsBefore + outs.length >= 3 ? outs[2 - outsBefore] : undefined;
  if (!third) return state.runs;
  if (forced(third) || (third.runner === 0 && third.base === 1)) return 0;
  return state.events.filter((event) => event.kind === 'score' && event.at < third.at).length;
}

/** Where each runner ended up, keeping one runner to a base; a runner caught between bases goes back to the last one touched. */
function ends(state: PlayState): number[] {
  const result = [0, 0, 0, 0];
  const taken = new Set<number>();
  const runners = [...state.runners].sort((a, b) => b.along - a.along);
  for (const runner of runners) {
    if (runner.out) continue;
    if (runner.scored) {
      result[runner.base] = 4;
      continue;
    }
    let base = Math.max(1, Math.min(3, runner.touched));
    while (taken.has(base) && base > 1) base--;
    if (taken.has(base)) continue;
    taken.add(base);
    result[runner.base] = base;
  }
  return result;
}

function outLine(event: PlayEvent): string {
  const runner = RUNNER_NAMES[event.runner ?? 0] ?? 'Runner';
  if (event.lane) return `${runner} out of the baseline`;
  if (event.passed) return `${runner} out for passing the runner ahead`;
  const how = event.doubledOff ? 'doubled off' : event.tag ? 'tagged out' : 'forced out';
  return `${runner} ${how} at ${BASE_NAMES[event.base ?? 0] ?? 'the bag'}`;
}

/** The finished play as the score keeps it, with the call: who caught it, who threw where, who was out and who scored. */
export function readOutcome(state: PlayState, hit: HitResult | null, outsBefore: number): PlayOutcome {
  const foul = state.hit === 'foul' && !state.caughtOnFly;
  if (foul) return { foul: true, outs: 0, runs: 0, ends: [0, 0, 0, 0], hit: false, call: 'Foul ball', ruling: 'FOUL' };
  const outs = state.events.filter((event) => event.kind === 'out');
  const batterOut = outs.find((event) => event.runner === 0);
  const fielded = state.events.find((event) => event.kind === 'catch' && !event.thrown);
  const lines: string[] = [];
  const batter = state.runners.find((runner) => runner.base === 0);
  const choice = outs.some((event) => event.runner !== 0 && forced(event));
  const stretched = !!batterOut && !state.caughtOnFly && !!batter && batter.touched >= 1;
  if (state.homeRun) lines.push(`Home run${hit ? `, ${feet(hit.distance)} ft` : ''}`);
  else if (state.caughtOnFly) {
    const how = fielded?.diving ? 'Diving catch' : fielded?.jumping ? 'Leaping catch' : '';
    const sacrifice = outsBefore + outs.length < 3 && state.events.some((event) => event.kind === 'score') && airOut(hit) === 'Fly out';
    lines.push(`${how ? `${how}! ` : ''}${sacrifice ? 'Sacrifice fly' : airOut(hit)} to ${name(fielded?.fielder)}`);
  } else if (batterOut?.lane && !stretched) {
    lines.push('Batter out of the baseline');
  } else if (batterOut && !stretched) {
    const holder = state.events.filter((event) => event.kind === 'catch' && event.at <= batterOut.at).pop();
    const by = fielded?.fielder === holder?.fielder ? `to ${name(fielded?.fielder)}, unassisted` : `${name(fielded?.fielder)} to ${name(holder?.fielder)}`;
    lines.push(`${hit && hit.kind !== 'ground' ? 'Thrown out at first' : 'Ground out'}, ${by}`);
  } else if (batter) {
    const bases = batter.scored ? 4 : Math.max(1, batter.touched);
    lines.push(choice ? "Fielder's choice" : `${HITS[bases] ?? 'Single'}${fielded ? ` to ${name(fielded.fielder)}` : ''}`);
  }
  for (const event of outs) if (event.runner !== 0 || stretched) lines.push(outLine(event));
  if (outs.length >= 2) lines.unshift(outs.length >= 3 ? 'Triple play' : 'Double play');
  const runs = countedRuns(state, outsBefore);
  if (runs > 0) lines.push(`${runs} run${runs > 1 ? 's' : ''} ${runs > 1 ? 'score' : 'scores'}`);
  const safe = !!batter && !batter.out;
  return {
    foul: false,
    outs: outs.length,
    runs,
    ends: ends(state),
    hit: (safe || stretched) && !state.caughtOnFly && !choice,
    call: lines.join('. '),
    ruling: state.homeRun ? 'HOME RUN' : outs.length > 0 ? 'OUT' : 'SAFE',
  };
}
