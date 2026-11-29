/**
 * What the player's keys and touch buttons mean right now. Jump and dive are part of being on foot everywhere;
 * every other context claims those keys for its own controls, or for none, and turns them off.
 */
export type ControlContext = 'onFoot' | 'fielding' | 'throwing' | 'batting' | 'baserunning' | 'pitching' | 'training' | 'board' | 'driving' | 'menu';

export function leapsIn(context: ControlContext): boolean {
  return context === 'onFoot' || context === 'fielding';
}
