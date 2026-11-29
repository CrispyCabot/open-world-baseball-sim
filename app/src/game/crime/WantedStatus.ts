/** The wanted level for the HUD, and what the police know: on the way, spotted, searching, watching your home, or lost and cooling off. */
export interface WantedStatus {
  level: number;
  state: 'responding' | 'spotted' | 'searching' | 'watched' | 'cooling' | 'tased' | 'jail';
  /** Seconds left before the police have lost you, while searching or watching. */
  lieLow: number;
  /** Seconds until the next star comes off, while cooling. */
  coolIn: number;
  /** Seconds until the police answer the crime, while responding. */
  respondIn: number;
}
