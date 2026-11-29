/** The wanted level for the HUD, and what the police know: spotted, searching, watching your home or lost. */
export interface WantedStatus {
  level: number;
  state: 'spotted' | 'searching' | 'watched' | 'lost' | 'tased' | 'jail';
  /** Seconds left before the police have lost you, while searching. */
  lieLow: number;
}
