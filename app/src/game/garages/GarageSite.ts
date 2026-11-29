/** Where a city puts one parking garage: the block it fills, the street face its entrance is on and its upper decks. */
export interface GarageSite {
  i: number;
  j: number;
  side: 'north' | 'south' | 'west' | 'east';
  /** Decks above the ground floor; the top one is the open roof. */
  decks: number;
}
