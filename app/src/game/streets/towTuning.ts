/** Every number that decides how many tow trucks come, when, and how they force their way to a wreck; the wiki reads these. */
export const TOW_TUNING = {
  /** One truck out on a tow job for every this many wrecks waiting, rounded up. */
  wrecksPerTruck: 2,
  /** The most trucks on tow jobs at once, and the most driving at all, drive-throughs included. */
  maxTowJobs: 5,
  maxTrucks: 6,
  /** How long a lone wreck sits before it is due a truck, and how long once this many are waiting. */
  dispatchDelay: 20,
  pileUp: 3,
  pileUpDelay: 5,
  /** How often the fleet looks for wrecks; at most one new truck is sent each look. */
  scanSeconds: 2,
  passEvery: [60, 150] as const,
  /** The longest vehicle a tow truck's bed takes; buses and rigs are left to clear themselves away. */
  maxTowedLength: 7.6,
  cruiseSpeed: 9,
  /** Blocked by anything but the player for this long, a truck shoves through at pushSpeed. */
  pushAfter: 2,
  pushSpeed: 4,
  /** No metres closer to where it is going in this long and the truck is stuck. */
  stuckSeconds: 15,
  stuckProgress: 1,
  /** A claimed wreck that stops being fair game for this long is given up. */
  lostAfter: 8,
  /** The truck hooks a wreck when its bed is this close. */
  hookReach: 11,
} as const;
