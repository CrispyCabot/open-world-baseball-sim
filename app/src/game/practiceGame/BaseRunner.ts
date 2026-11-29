/** A batter or runner in a practice game: their team (0 away, 1 home) and their slot in its batting order. */
export interface BaseRunner {
  team: number;
  slot: number;
}
