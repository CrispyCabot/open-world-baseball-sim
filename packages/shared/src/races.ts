/** What a street race pays for finishing first, second and third; a later place wins nothing. Entering is free. */
export const RACE_PRIZES = [500, 200, 75] as const;

/** How many street racers line up against the player. */
export const RACE_RIVALS = 3;

export function racePrize(place: number): number {
  return RACE_PRIZES[place - 1] ?? 0;
}
