/** How the police see, chase and catch; the wiki reads these so its numbers follow the game. */
export const POLICE = {
  /** Metres an officer can see the player across, with nothing in the way. */
  sight: 60,
  /** The same at night, when the streets are dark. */
  nightSight: 40,
  /** Seconds out of every officer's sight before the police lose track of the player, from one star up. */
  loseAfter: [30, 30, 35, 40, 45],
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
  /** From this many stars, officers past the first fromStation come as patrols already on the road nearby. */
  patrolStars: 3,
  fromStation: 2,
  /** Seconds between patrols joining, and how far from the player they turn up, always out of sight. */
  patrolGap: 2,
  patrolNear: 110,
  patrolFar: 180,
  /** Cars that drive straight at the player while the police know where they are; the rest cut them off ahead. */
  chasers: 2,
  /** Roadblocks: two cruisers across the road with a spike strip in front, from this many stars. */
  roadblock: {
    stars: 3,
    /** At the same time, from no stars up. */
    byLevel: [0, 0, 0, 1, 1, 2],
    /** Seconds between new ones. */
    gap: 14,
    /** Metres ahead of the player, along the road they are on, that one goes up. */
    near: 70,
    far: 260,
    /** Seconds one stays up once the player is nowhere near. */
    life: 75,
    /** Damage the spikes do, and the share of top speed a car with shredded tyres keeps. */
    spikeDamage: 20,
    flatSpeed: 0.7,
  },
  /** The helicopter at five stars: it sees whoever stands in its spotlight, whatever is in the way. */
  helicopter: {
    stars: 5,
    speed: 26,
    height: 34,
    beam: 12,
  },
  /** Stealing jewelry sets off the store's alarm. */
  alarm: {
    /** Seconds the alarm keeps telling the police where the player is, like a witness tip. */
    tipSeconds: 30,
    /** Patrol cars that answer it at once, on top of the station's officers. */
    units: 2,
    /** Seconds it rings. */
    rings: 25,
  },
} as const;
