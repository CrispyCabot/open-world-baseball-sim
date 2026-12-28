import { RACE_PRIZES, RACE_RIVALS, formatMoney, racePrize } from '@owbs/shared';
import * as THREE from 'three';
import type { Area } from '../Area.js';
import { audio } from '../audio/audio.js';
import { Avatar } from '../Avatar.js';
import type { BuildingRecord } from '../buildings/BuildingRecord.js';
import type { PavementSpot } from '../buildings/PavementSpot.js';
import { pavementSpots, spreadSpots } from '../buildings/pavementSpots.js';
import type { Pilot } from '../crash/Pilot.js';
import type { Economy } from '../Economy.js';
import { CURB_HEIGHT } from '../layout.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { Navigation } from '../navigation/Navigation.js';
import type { RoadGraph } from '../navigation/RoadGraph.js';
import { buildRoadGraph } from '../navigation/roads.js';
import type { Random } from '../random.js';
import { dealerSpec } from '../stores/carSpecs.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import type { PointOfInterest } from '../worldmap/PointOfInterest.js';
import { CheckpointGate } from './CheckpointGate.js';
import { ordinal } from './ordinal.js';
import type { RacePose } from './RacePose.js';
import { RaceDriver } from './RaceDriver.js';
import type { Racer } from './Racer.js';
import type { RaceStarter } from './RaceStarter.js';
import type { RaceStatus } from './RaceStatus.js';
import type { RaceTrack } from './RaceTrack.js';
import { raceTrack } from './track.js';
import { RACE } from './tuning.js';

const RACE_CAR = 'rallyCoupe';
const PLAYER_PAINT = '#f2c14e';
const RIVAL_PAINTS = ['#c8423a', '#2f6db3', '#4f8a6a'];
/** Metres a race starter keeps from the police station, the Sketchy Shop and the getaway spots. */
const FROM_LANDMARKS = 40;
const STARTERS = [
  { name: 'Dex', look: { skin: '#8d5a3b', hair: '#121010', hairStyle: 'buzz', facialHair: 'goatee', shirt: '#c8423a', pants: '#1d1f24', shoes: '#f2f0ea', cap: false, capColor: '#c8423a' } },
  { name: 'Marisol', look: { skin: '#c99772', hair: '#2b1810', hairStyle: 'ponytail', facialHair: 'none', shirt: '#1f2a44', pants: '#2c2f36', shoes: '#e9e6df', cap: true, capColor: '#f2c14e' } },
  { name: 'Kenji', look: { skin: '#e0b48f', hair: '#0f0f12', hairStyle: 'mohawk', facialHair: 'none', shirt: '#25211e', pants: '#3a3f47', shoes: '#c8423a', cap: false, capColor: '#25211e' } },
] as const;

/** Where the race starters stand: spread over the city on plain buildings, clear of the crime landmarks. */
export function raceStarterSpots(records: readonly BuildingRecord[], landmarks: readonly GroundPoint[]): PavementSpot[] {
  const away = (spot: GroundPoint) => Math.min(Infinity, ...landmarks.map((mark) => Math.hypot(spot.x - mark.x, spot.z - mark.z)));
  const pool = pavementSpots(records).filter((spot) => away(spot) >= FROM_LANDMARKS);
  return spreadSpots(pool, STARTERS.length, away);
}

/**
 * Street races: starters on the pavement round the city, and the race one of them starts. The player and the rivals are
 * put on the grid of a random course in identical rally coupes, count down, and race through the checkpoints to the
 * finish; the first three are paid, then the player is put back beside the starter.
 */
export class Races {
  readonly group = new THREE.Group();
  readonly starters: RaceStarter[];
  private readonly people: Avatar[] = [];
  private graph: RoadGraph = buildRoadGraph();
  private track: RaceTrack | null = null;
  private racers: Racer[] = [];
  private starter: RaceStarter | null = null;
  private countdown = 0;
  private seconds = 0;
  private finishers = 0;
  /** Seconds since the player finished, or null before. */
  private after: number | null = null;
  private readonly gate = new CheckpointGate();

  constructor(
    spots: readonly PavementSpot[],
    private readonly economy: Economy,
    private readonly announce: (text: string) => void,
    private readonly navigation: Navigation,
  ) {
    this.starters = spots.flatMap((spot, n) => {
      const who = STARTERS[n];
      if (!who) return [];
      const person = new Avatar();
      person.setAppearance({ ...who.look });
      person.root.position.set(spot.x, CURB_HEIGHT, spot.z);
      person.root.rotation.y = spot.heading;
      this.people.push(person);
      this.group.add(person.root);
      return [{ name: who.name, spot }];
    });
    this.group.add(this.gate.group);
  }

  /** Closes the roads the ballpark has grown over, as the city map does. */
  setBlocked(blocked: readonly Area[]) {
    this.graph = buildRoadGraph(blocked);
  }

  /** True from the countdown until the player is back beside the starter. */
  get running(): boolean {
    return this.racers.length > 0;
  }

  /** True during the countdown, while every car has to wait on the grid. */
  get holding(): boolean {
    return this.countdown > 0;
  }

  /** The player's race car, or null with no race on. */
  get car(): Vehicle | null {
    return this.racers[0]?.vehicle ?? null;
  }

  /** Where the player goes back to once the race is over, standing in front of the starter and facing them. */
  get returnPose(): RacePose | null {
    const spot = this.starter?.spot;
    if (!spot) return null;
    return { x: spot.x + Math.sin(spot.heading) * 1.8, z: spot.z + Math.cos(spot.heading) * 1.8, heading: spot.heading + Math.PI };
  }

  vehicles(): Vehicle[] {
    return this.racers.map((racer) => racer.vehicle);
  }

  pilots(): Pilot[] {
    return this.racers.flatMap((racer) => (racer.driver ? [{ vehicle: racer.vehicle, control: racer.driver.control }] : []));
  }

  points(): PointOfInterest[] {
    return this.starters.map(({ name, spot }) => ({
      id: `race:${spot.id}`,
      kind: 'race',
      label: `Street race, ${name}`,
      detail: `${RACE_RIVALS} rivals, ${formatMoney(RACE_PRIZES[0])} to win`,
      x: spot.x,
      z: spot.z,
    }));
  }

  /** On foot beside a starter: the prompt to race, and whether pressing use just put the player on a grid. */
  offer(at: GroundPoint, interact: boolean, refusal: string | null, random: Random): { prompt: string; used: boolean; started: boolean } {
    const starter = this.running ? null : this.starters.find(({ spot }) => Math.hypot(spot.x - at.x, spot.z - at.z) <= RACE.talkReach);
    if (!starter) return { prompt: '', used: false, started: false };
    if (refusal) return { prompt: `${starter.name}: ${refusal}`, used: false, started: false };
    const prompt = `E  Race ${starter.name}: ${RACE_RIVALS} rivals, ${formatMoney(RACE_PRIZES[0])} to win`;
    if (!interact) return { prompt, used: false, started: false };
    return { prompt, used: true, started: this.start(starter, random) };
  }

  private start(starter: RaceStarter, random: Random): boolean {
    const track = raceTrack(this.graph, random, RACE_RIVALS + 1);
    if (!track) {
      this.announce(`${starter.name}: the roads are too closed off for a race right now`);
      return false;
    }
    this.track = track;
    this.starter = starter;
    this.racers = track.grid.map((pose, slot) => {
      const vehicle = new Vehicle(dealerSpec(RACE_CAR), slot === 0 ? PLAYER_PAINT : (RIVAL_PAINTS[slot - 1] ?? PLAYER_PAINT));
      vehicle.setPose(pose.x, pose.z, pose.heading);
      vehicle.build(true);
      if (vehicle.object) this.group.add(vehicle.object);
      const driver = slot === 0 ? null : new RaceDriver(track.path, RACE.rivalPace[slot - 1] ?? 1, RACE.rivalLines[slot - 1] ?? 0);
      return { vehicle, driver, next: 0, place: null };
    });
    this.countdown = RACE.countdown;
    this.seconds = 0;
    this.finishers = 0;
    this.after = null;
    const pole = track.grid[0];
    this.navigation.clear();
    if (pole) this.navigation.update(pole.x, pole.z, true, 0);
    this.guide(0);
    audio.play('race.countdown');
    this.announce(`${starter.name}: ${Math.round(track.length / 10) * 10} m through ${track.checkpoints.length} checkpoints. Go on green`);
    return true;
  }

  /** Steps the race, the rivals keeping clear of everything on the road; true once the player should go back beside the starter. */
  update(dt: number, driving: Vehicle | null, road: readonly Vehicle[]): boolean {
    const track = this.track;
    const mine = this.racers[0];
    if (!track || !mine) return false;
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const now = Math.ceil(this.countdown);
      if (this.countdown <= 0) audio.play('race.go');
      else if (now < before) audio.play('race.countdown');
    } else this.seconds += dt;
    for (const racer of this.racers) {
      if (this.countdown <= 0 && racer.place === null) this.pass(racer, track);
      if (!racer.driver) continue;
      if (this.countdown > 0 || racer.place !== null) racer.driver.hold(racer.vehicle);
      else racer.driver.update(dt, racer.vehicle, road);
    }
    if (this.after !== null) {
      this.after += dt;
      return this.after >= RACE.afterFinish;
    }
    if (driving !== mine.vehicle) {
      this.announce('You left the race');
      return true;
    }
    if (mine.vehicle.wrecked) {
      this.announce('Your race car is wrecked: race over');
      return true;
    }
    return false;
  }

  /** Counts the racer through its next checkpoint once it is close enough, and in at the finish. */
  private pass(racer: Racer, track: RaceTrack) {
    const goal = track.checkpoints[racer.next];
    if (!goal || Math.hypot(goal.x - racer.vehicle.x, goal.z - racer.vehicle.z) > RACE.checkpointRadius) return;
    racer.next++;
    const player = racer === this.racers[0];
    if (racer.next < track.checkpoints.length) {
      if (player) {
        audio.play('race.checkpoint');
        this.guide(racer.next);
      }
      return;
    }
    racer.place = ++this.finishers;
    if (!player) return;
    this.after = 0;
    this.gate.hide();
    if (this.navigation.destination?.source === 'race') this.navigation.clear();
    audio.play('race.finish');
    const prize = racePrize(racer.place);
    if (prize > 0) this.economy.money += prize;
    this.announce(`You finished ${ordinal(racer.place)} of ${this.racers.length} in ${this.seconds.toFixed(1)} s${prize > 0 ? `: ${formatMoney(prize)}` : ''}`);
  }

  /** Sets the route and the gate to the player's next checkpoint. */
  private guide(next: number) {
    const track = this.track;
    const goal = track?.checkpoints[next];
    if (!track || !goal) return;
    const from = track.path[track.path.indexOf(goal) - 1] ?? goal;
    const finish = next === track.checkpoints.length - 1;
    this.gate.show(goal, from, finish);
    this.navigation.setDestination({ x: goal.x, z: goal.z, label: finish ? 'Finish' : `Checkpoint ${next + 1} of ${track.checkpoints.length}`, source: 'race', radius: 3, exact: true });
  }

  /** Takes the race cars away and returns where the player should stand. */
  end(): RacePose | null {
    const pose = this.returnPose;
    for (const racer of this.racers) {
      racer.vehicle.object?.removeFromParent();
      racer.vehicle.dispose();
    }
    this.racers = [];
    this.track = null;
    this.starter = null;
    this.countdown = 0;
    this.gate.hide();
    if (this.navigation.destination?.source === 'race') this.navigation.clear();
    return pose;
  }

  status(): RaceStatus | null {
    const track = this.track;
    const mine = this.racers[0];
    if (!track || !mine) return null;
    const progress = (racer: Racer) => {
      if (racer.place !== null) return 1e9 - racer.place;
      const goal = track.checkpoints[racer.next];
      return racer.next * 1e5 - (goal ? Math.hypot(goal.x - racer.vehicle.x, goal.z - racer.vehicle.z) : 0);
    };
    const ours = progress(mine);
    return {
      place: mine.place ?? 1 + this.racers.filter((racer) => racer !== mine && (racer.place !== null || progress(racer) > ours)).length,
      racers: this.racers.length,
      checkpoint: mine.next,
      checkpoints: track.checkpoints.length,
      countdown: this.countdown > 0 ? Math.ceil(this.countdown) : null,
      seconds: Math.floor(this.seconds),
      finished: mine.place !== null,
    };
  }

  /** The starters' idle sway. */
  animate(dt: number) {
    for (const person of this.people) person.update(dt, 0, false, false);
  }
}
