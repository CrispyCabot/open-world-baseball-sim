/** Every number that shapes how traffic drives, keeps its distance, gives way and crashes. */
export const TRAFFIC = {
  /** m/s. */
  cruiseSpeed: 9,
  /** m/s, for a car that is smoking. */
  limpSpeed: 6,
  /** m/s^2 speeding back up. */
  accelerate: 3,
  /** m/s^2 a car plans its stops with; it may brake up to `brake`, and `emergencyBrake` once the gap is gone. */
  comfortBrake: 4,
  brake: 8,
  emergencyBrake: 16,
  /** Metres kept clear in front of the bumper when stopped behind anything, plus this many seconds of travel when moving. */
  stopGap: 2.5,
  headway: 0.8,
  /** Metres added to each side of a car's own path when looking for anything in the way. */
  sideMargin: 0.35,
  /** Metres of its own path ahead a car looks along, and the step between the poses it checks. */
  lookAhead: 22,
  lookStep: 1,
  /** Metres to the player on foot, in the lane ahead, at which a car stops. */
  walkerStop: 6,
  /** The two points of a car that follow the lane, either side of its middle, as a share of its length. */
  axleShare: 0.3,
  /** Seconds ahead two cars' paths are checked for meeting at a junction or a merge, and the step between checks. */
  yieldHorizon: 3,
  yieldStep: 0.25,
  /** Metres either car's body is grown by when checking whether their paths meet. */
  yieldMargin: 0.5,
  /** m/s a slow or stopped car counts as moving at, so it still sees whether it may pull away. */
  probeSpeed: 5,
  /** Seconds two arrivals may differ by and still count as a tie, settled by which car came first. */
  yieldTie: 0.25,
  /** Metres round a car in which other vehicles are checked for giving way. */
  yieldRange: 40,
  /** Gives way this long without moving and it takes the junction for `boldFor` seconds, so a ring of cars never locks. */
  jamLimit: 4,
  boldFor: 2,
  /** Seconds a ring of cars blocking each other waits before the last of them backs up, at this speed, needing this many metres behind it. */
  tangledFor: 1,
  reverseSpeed: 1.5,
  reverseRoom: 1.5,
  /** Seconds that car then stays put, letting the others go first. */
  deferFor: 3,
  /** A jolt bigger than this (m/s) knocks a car off its route; touching another vehicle always does. */
  knockDv: 0.5,
  /** Seconds still before a knocked car tries to pull back into its lane, and metres it may be from it. */
  settle: 2.5,
  rejoinDistance: 3.5,
  /** Metres behind the spot it pulls back into that must hold nothing moving. */
  rejoinBehind: 10,
  /** Seconds a knocked car that cannot rejoin waits before it is cleared, and how long a wreck stays. */
  giveUp: 40,
  wreckClear: 25,
  /** Metres from the player beyond which cars are cleared and new ones appear. */
  clearDistance: 70,
  /** A new car needs this many metres to the nearest car in traffic and half of it to anything else. */
  spawnClearance: 16,
  /** Seconds between refills of a loop that is short of cars. */
  refillSeconds: 1,
  /** Chance per second that a car looks for a curb spot to park in, and the metres ahead it looks. */
  parkChance: 1 / 90,
  parkAhead: [16, 22, 28] as readonly number[],
  /** m/s^2 a car slows at while pulling into a spot. */
  parkBrake: 2.5,
  /** Held up this long halfway into a spot, a car gives up and pulls back into its lane. */
  pullGiveUp: 6,
  /** Metres to the player past which a car is not drawn, past the fog. */
  drawDistance: 300,
  hijackReach: 1.6,
  hijackSpeed: 3,
};
