import { MOMENTUM_EFFECTS, gameAttendance, momentumCurve } from '@owbs/shared';

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function times(factor: number): string {
  return `x${Number(factor.toFixed(2))}`;
}

/** What a momentum does at the ballpark, in a sentence. */
export function momentumEffects(momentum: number): string {
  return `Season games fill ${percent(gameAttendance('season', momentum))} of the seats and the playoff ${percent(gameAttendance('playoff', momentum))}. Each fan buys ${times(momentumCurve(momentum, MOMENTUM_EFFECTS.appetite))} as much at the concession stands and accepts prices ${times(momentumCurve(momentum, MOMENTUM_EFFECTS.price))} the usual.`;
}
