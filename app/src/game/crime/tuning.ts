/** How the police see, chase and catch; the wiki reads these so its numbers follow the game. */
export const POLICE = {
  /** Metres an officer can see the player across, with nothing in the way. */
  sight: 60,
  /** The same at night, when the streets are dark. */
  nightSight: 40,
  /** Seconds out of every officer's sight before the police lose track of the player. */
  loseAfter: 30,
  /** Seconds lying low, once lost, that take each star off, from one star up; seen again or a new crime starts the star over. */
  coolOff: [45, 45, 50, 55, 60],
  /** Metres round the last known spot the police search once they stop knowing where the player is, growing every second after. */
  searchStart: 25,
  searchGrowth: 2.5,
  searchMax: 140,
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
