/** How the police see, chase and catch; the wiki reads these so its numbers follow the game. */
export const POLICE = {
  /** Metres an officer can see the player across, with nothing in the way. */
  sight: 60,
  /** Seconds out of every officer's sight before the police lose track of the player. */
  loseAfter: 30,
  /** Seconds a witness's tip keeps the police on the player after a crime, seen or not. */
  tipSeconds: 15,
  /** Seen this many seconds before going into a home, the police watch that home. */
  seenGoingIn: 3,
  /** Metres an officer on foot has to close to tase the player. */
  taseReach: 1,
  /** Seconds the player stays down after a tase before the arrest. */
  taseFreeze: 1.2,
  /** Seconds an officer stays down after a bullet. */
  knockedDown: 6,
  /** Bullets that put a police car out of action. */
  hitsToDisable: 3,
  /** Damage each bullet does to a police car, out of 100. */
  carDamagePerShot: 25,
  /** Metres the gun reaches. */
  gunRange: 45,
  /** Seconds between shots. */
  gunCooldown: 0.45,
  /** Seconds between officers leaving the station. */
  dispatchGap: 1.6,
} as const;
