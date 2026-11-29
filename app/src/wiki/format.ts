import type { Action, Controls } from '@owbs/shared';
import { keyLabel } from '../ui/keyLabel.js';

const MPH = 2.23694;

/** Every key bound to an action, as "E or F", or "unbound". */
export function keysFor(controls: Controls, action: Action): string {
  const keys = controls.keys[action].map(keyLabel);
  if (keys.length === 0) return 'unbound';
  return keys.length === 1 ? (keys[0] ?? '') : `${keys.slice(0, -1).join(', ')} or ${keys[keys.length - 1]}`;
}

/** The first key bound to an action, for running text. */
export function keyFor(controls: Controls, action: Action): string {
  const code = controls.keys[action][0];
  return code ? keyLabel(code) : 'an unbound key';
}

export function mph(metresPerSecond: number): string {
  return `${Math.round(metresPerSecond * MPH)} mph`;
}

export function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export function times(factor: number): string {
  return `x${Number(factor.toFixed(2))}`;
}

export function duration(seconds: number): string {
  if (seconds >= 3600 && seconds % 3600 === 0) return `${seconds / 3600} h`;
  if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60} min`;
  return `${Number(seconds.toFixed(1))} s`;
}
