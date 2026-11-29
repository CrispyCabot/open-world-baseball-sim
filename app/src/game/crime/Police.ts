import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { Pilot } from '../crash/Pilot.js';
import { LANE_OFFSET } from '../layout.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import type { Vehicle } from '../vehicles/Vehicle.js';
import { Helicopter } from './Helicopter.js';
import { Officer } from './Officer.js';
import type { PoliceTarget } from './PoliceTarget.js';
import type { PoliceWorld } from './PoliceWorld.js';
import { roadsAhead } from './predict.js';
import type { RoadAhead } from './RoadAhead.js';
import { Roadblock, roadblockLayout } from './Roadblock.js';
import type { SearchArea } from './SearchArea.js';
import type { StationSpot } from './StationSpot.js';
import { POLICE } from './tuning.js';

const LOOK_EVERY = 0.25;
const ROLES_EVERY = 0.5;
const LEAVE_DISTANCE = 80;
const LEAVE_LIMIT = 25;
/** Rough pace of a police car across town, counting corners, for guessing who can reach a crossing first. */
const CRUISE = 26;
/** Cut-off crossings and held ways out are kept at least this far apart, so the force spreads over the grid. */
const SPREAD = 30;
const HOLD_SPREAD = 45;
const CLEARANCE = 7;
const ROADBLOCK_APART = 60;
const SIDES = [0, 1, -1, 0.5, -0.5];
const ARRIVED = 8;

/**
 * Every officer on duty and how they work together. While they know where the player is, the nearest cars chase and the
 * rest race for crossings ahead; once not, most spread out to sweep the search area and past it and a third wait at the
 * ways out. From three stars, patrols already on the road join in and roadblocks go up; at five, a helicopter.
 */
export class Police {
  readonly group = new THREE.Group();
  readonly officers: Officer[] = [];
  /** Officers still to come out. */
  private queued = 0;
  private untilNext = 0;
  private untilPatrol = 0;
  private sinceLook = LOOK_EVERY;
  private sinceRoles = ROLES_EVERY;
  private sinceRoadblock = 0;
  private level = 0;
  private readonly pilots: Pilot[] = [];
  private readonly searches = new Map<Officer, GroundPoint>();
  /** When each crossing was last given to a searcher, by its index in the road graph. */
  private readonly swept = new Map<number, number>();
  private clock = 0;
  private readonly goals = new Map<Officer, GroundPoint>();
  private readonly roadblocks: Roadblock[] = [];
  private helicopter: Helicopter | null = null;
  private sweep: GroundPoint | null = null;
  /** Which way the player was last known to be heading, for guessing where they went. */
  private readonly heading = new THREE.Vector2();
  private seed = 1;
  private spawned = 0;

  constructor(private readonly station: StationSpot) {}

  /** True when any officer or the helicopter could see the player at the last look. */
  get seeing(): boolean {
    return this.officers.some((officer) => officer.sees) || !!this.helicopter?.sees;
  }

  get active(): boolean {
    return this.officers.length > 0 || this.queued > 0 || this.helicopter !== null;
  }

  /** Brings the force on duty to this many officers: more come out, or the farthest go back to the station. Roadblocks are on top. */
  call(count: number, x: number, z: number, level: number) {
    this.level = level;
    const duty = this.officers.filter((officer) => !officer.leaving && !officer.post);
    if (count >= duty.length + this.queued) {
      this.queued = count - duty.length;
      return;
    }
    this.queued = Math.max(0, count - duty.length);
    const away = (officer: Officer) => Math.hypot(officer.x - x, officer.z - z);
    for (const officer of duty.sort((a, b) => away(b) - away(a)).slice(0, Math.max(0, duty.length - count))) {
      officer.leaving = true;
      officer.driver.replan();
    }
  }

  /** Puts up to this many of the officers still to come on the road near the player at once, out of their sight: an alarm's answer. */
  rush(count: number, target: GroundPoint, world: PoliceWorld) {
    for (let n = 0; n < count && this.queued > 0; n++) if (this.patrol(target, world)) this.queued--;
  }

  /** The cars the officers drive, for crashes, traffic and the minimap. */
  cars(): Vehicle[] {
    return this.officers.map((officer) => officer.car);
  }

  /** The cars being driven this frame, with the controls their officers chose. */
  driven(): Pilot[] {
    this.pilots.length = 0;
    for (const officer of this.officers) if (officer.inCar && !officer.car.wrecked) this.pilots.push({ vehicle: officer.car, control: officer.driver.control });
    return this.pilots;
  }

  /** Steps everyone; search is where the police will go, round the player's spot while live. Returns true when someone tased the player. */
  update(dt: number, target: PoliceTarget, search: SearchArea, world: PoliceWorld): boolean {
    this.clock += dt;
    if (target.live && Math.hypot(target.vx, target.vz) > 2) this.heading.set(target.vx, target.vz).normalize();
    this.dispatch(dt, target, world);
    this.sinceLook += dt;
    if (this.sinceLook >= LOOK_EVERY) {
      this.sinceLook = 0;
      for (const officer of this.officers) {
        const distance = Math.hypot(target.x - officer.x, target.z - officer.z);
        officer.sees = !officer.leaving && !officer.knockedDown && distance < world.sight && world.clear(officer.x, officer.z, target.x, target.z);
      }
    }
    this.sinceRoles += dt;
    if (this.sinceRoles >= ROLES_EVERY) {
      this.sinceRoles = 0;
      this.assign(target, search, world);
    }
    this.keepRoadblocks(dt, target, search, world);
    let tased = false;
    for (const officer of [...this.officers]) {
      if (officer.update(dt, target, this.goalFor(officer, target, search, world), world, this.officers)) tased = true;
      if (officer.leaving) {
        officer.leftFor += dt;
        const away = Math.hypot(target.x - officer.x, target.z - officer.z);
        if (away > LEAVE_DISTANCE || officer.leftFor > LEAVE_LIMIT) this.remove(officer);
      }
    }
    if (target.live) this.searches.clear();
    this.fly(dt, target, search, world);
    return tased;
  }

  /** Where the spike strip a vehicle has just run over lies, if it has. */
  spikes(vehicle: Vehicle): GroundPoint | null {
    for (const block of this.roadblocks) if (block.strip.runOver(vehicle)) return { x: block.strip.x, z: block.strip.z };
    return null;
  }

  private goalFor(officer: Officer, target: PoliceTarget, search: SearchArea, world: PoliceWorld): GroundPoint {
    if (officer.leaving) return this.station.door;
    if (officer.post) return officer.post;
    const goal = this.goals.get(officer);
    if (target.live) {
      if (goal && officer.role === 'cutoff' && officer.inCar) return goal;
      if (!officer.inCar || officer.sees) return target;
      const ahead = Math.min(2, Math.hypot(target.x - officer.x, target.z - officer.z) / 35);
      return { x: target.x + target.vx * ahead, z: target.z + target.vz * ahead };
    }
    if (goal && officer.role === 'hold') return goal;
    return this.searchGoal(officer, target, search, world);
  }

  /** Hands out the jobs: who chases, who cuts the player off and where, who searches and who waits at a way out. */
  private assign(target: PoliceTarget, search: SearchArea, world: PoliceWorld) {
    const previous = new Map(this.goals);
    this.goals.clear();
    const duty = this.officers.filter((officer) => !officer.leaving && !officer.post);
    const from = target.live ? target : search;
    duty.sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
    if (target.live) {
      const speed = Math.hypot(target.vx, target.vz);
      const ahead = target.vehicle ? roadsAhead(world.graph, target.x, target.z, target.vx, target.vz) : [];
      const taken: RoadAhead[] = [];
      let chasers = 0;
      for (const officer of duty) {
        const pick = chasers >= POLICE.chasers && officer.inCar ? this.cutoff(officer, ahead, taken, speed) : null;
        if (pick) {
          officer.role = 'cutoff';
          taken.push(pick);
          this.goals.set(officer, pick);
          continue;
        }
        officer.role = 'chase';
        officer.side = SIDES[chasers % SIDES.length] ?? 0;
        chasers++;
      }
      return;
    }
    const exits = duty.length > 2 ? this.exits(search, world) : [];
    let holders = Math.floor(duty.length * POLICE.search.holdShare);
    for (const officer of duty) officer.role = 'search';
    const hold = (officer: Officer, exit: GroundPoint) => {
      exits.splice(exits.indexOf(exit), 1);
      officer.role = 'hold';
      this.goals.set(officer, exit);
      holders--;
    };
    for (const officer of duty) {
      const was = previous.get(officer);
      const kept = was && exits.find((exit) => Math.hypot(exit.x - was.x, exit.z - was.z) < HOLD_SPREAD / 2);
      if (kept && holders > 0) hold(officer, kept);
    }
    for (const officer of [...duty].reverse()) {
      if (holders <= 0 || exits.length === 0) break;
      if (officer.role === 'hold') continue;
      const nearest = exits.reduce((best, exit) => (Math.hypot(exit.x - officer.x, exit.z - officer.z) < Math.hypot(best.x - officer.x, best.z - officer.z) ? exit : best));
      hold(officer, nearest);
    }
  }

  /** The crossing ahead of the player this car can reach before them, soonest first; straight on beats a side road. */
  private cutoff(officer: Officer, ahead: readonly RoadAhead[], taken: readonly RoadAhead[], speed: number): RoadAhead | null {
    let best: RoadAhead | null = null;
    let bestScore = Infinity;
    for (const crossing of ahead) {
      if (crossing.distance < 15 || taken.some((other) => Math.hypot(other.x - crossing.x, other.z - crossing.z) < SPREAD)) continue;
      const mine = (Math.hypot(officer.x - crossing.x, officer.z - crossing.z) * 1.3) / CRUISE;
      const theirs = crossing.distance / Math.max(10, speed);
      const score = mine < theirs + 1 ? theirs + (crossing.step < 0 ? 3 : 0) : 100 + mine - theirs;
      if (score < bestScore) {
        bestScore = score;
        best = crossing;
      }
    }
    return best;
  }

  /** Crossings round the edge of the search area, the way the player was heading first, spread apart. */
  private exits(search: SearchArea, world: PoliceWorld): GroundPoint[] {
    const radius = Math.max(40, search.radius);
    const scored: { point: GroundPoint; score: number }[] = [];
    for (const node of world.graph.nodes) {
      const dx = node.x - search.x;
      const dz = node.z - search.z;
      const distance = Math.hypot(dx, dz);
      if (distance < radius * 0.6 || distance > radius + 40) continue;
      const toward = distance > 0 ? (dx * this.heading.x + dz * this.heading.y) / distance : 0;
      scored.push({ point: node, score: Math.abs(distance - radius) - 30 * toward });
    }
    scored.sort((a, b) => a.score - b.score);
    const kept: GroundPoint[] = [];
    for (const { point } of scored) if (kept.every((other) => Math.hypot(other.x - point.x, other.z - point.z) >= HOLD_SPREAD)) kept.push(point);
    return kept;
  }

  /** A crossing to sweep, picked again on arrival; searchers spread over the area and past it rather than bunching up. */
  private searchGoal(officer: Officer, target: PoliceTarget, search: SearchArea, world: PoliceWorld): GroundPoint {
    let goal = this.searches.get(officer);
    if (!goal || Math.hypot(goal.x - officer.x, goal.z - officer.z) < ARRIVED) {
      goal = this.sweepFrom(officer, target, search, world) ?? this.pointIn(search);
      this.searches.set(officer, goal);
      officer.driver.replan();
    }
    return goal;
  }

  /**
   * Scores every crossing: near a ring picked at random (sometimes past the edge), away from other searchers and
   * crossings swept lately, not too far to drive, and leaning toward the player's side of the area by the hunch.
   */
  private sweepFrom(officer: Officer, target: PoliceTarget, search: SearchArea, world: PoliceWorld): GroundPoint | null {
    const tune = POLICE.search;
    const radius = Math.max(40, search.radius);
    const ring = this.random() < tune.range ? radius * (1 + (tune.reach - 1) * this.random()) : radius * (0.2 + 0.85 * this.random());
    const hunch = tune.hunch[Math.min(tune.hunch.length, Math.max(1, this.level)) - 1] ?? 0;
    const toPlayer = Math.hypot(target.x - search.x, target.z - search.z);
    const others: GroundPoint[] = [];
    for (const other of this.officers) {
      if (other === officer || other.leaving) continue;
      others.push(other);
      const goal = this.searches.get(other);
      if (goal) others.push(goal);
    }
    let best = -1;
    let bestScore = Infinity;
    world.graph.nodes.forEach((node, index) => {
      const dx = node.x - search.x;
      const dz = node.z - search.z;
      const distance = Math.hypot(dx, dz);
      if (distance > radius * tune.reach) return;
      const toward = distance > 1 && toPlayer > 1 ? (dx * (target.x - search.x) + dz * (target.z - search.z)) / (distance * toPlayer) : 0;
      const crowded = others.some((other) => Math.hypot(other.x - node.x, other.z - node.z) < tune.spread);
      const lately = this.clock - (this.swept.get(index) ?? -Infinity) < tune.revisit;
      const score =
        Math.abs(distance - ring) * 0.6 +
        Math.hypot(node.x - officer.x, node.z - officer.z) * 0.2 +
        (crowded ? 120 : 0) +
        (lately ? 90 : 0) -
        hunch * radius * toward +
        this.random() * 15;
      if (score < bestScore) {
        bestScore = score;
        best = index;
      }
    });
    const node = world.graph.nodes[best];
    if (!node) return null;
    this.swept.set(best, this.clock);
    return { x: node.x, z: node.z };
  }

  private pointIn(search: SearchArea): GroundPoint {
    const angle = this.random() * Math.PI * 2;
    const reach = search.radius * (0.3 + 0.7 * this.random());
    return { x: search.x + Math.cos(angle) * reach, z: search.z + Math.sin(angle) * reach };
  }

  private random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private get patrolling(): boolean {
    return this.level >= POLICE.patrolStars;
  }

  /** The first few walk out of the station; from three stars the rest turn up as patrols already on the road nearby. */
  private dispatch(dt: number, target: PoliceTarget, world: PoliceWorld) {
    this.untilNext -= dt;
    this.untilPatrol -= dt;
    if (this.queued <= 0) return;
    const duty = this.officers.filter((officer) => !officer.leaving && !officer.post).length;
    const patrols = this.patrolling && duty >= POLICE.fromStation;
    if (patrols) {
      if (this.untilPatrol > 0) return;
      this.untilPatrol = POLICE.patrolGap;
      if (this.patrol(target, world)) {
        this.queued--;
        return;
      }
    }
    if (this.untilNext > 0) return;
    this.untilNext = POLICE.dispatchGap;
    this.queued--;
    const { door, heading, curb } = this.station;
    const lane = this.officers.filter((officer) => Math.hypot(officer.car.x - curb.x, officer.car.z - curb.z) < 6).length;
    const back = lane * 6.5;
    const spot = { x: curb.x - Math.sin(curb.heading) * back, z: curb.z - Math.cos(curb.heading) * back, heading: curb.heading };
    this.add(new Officer(new THREE.Vector3(door.x, 0.2, door.z), heading, spot, false, this.stagger()));
  }

  private stagger(): number {
    this.spawned++;
    return (this.spawned * 0.618) % 1;
  }

  /** A car already driving, just past a crossing patrolNear to patrolFar from the player and out of their sight, heading their way. */
  private patrol(near: GroundPoint, world: PoliceWorld): boolean {
    const { graph } = world;
    const choices: { x: number; z: number; heading: number }[] = [];
    graph.nodes.forEach((node, index) => {
      const distance = Math.hypot(node.x - near.x, node.z - near.z);
      if (distance < POLICE.patrolNear || distance > POLICE.patrolFar || this.inView(node, near, world)) return;
      let best: { x: number; z: number; heading: number } | null = null;
      let bestToward = -Infinity;
      for (const link of graph.links[index] ?? []) {
        const edge = graph.edges[link];
        const other = edge ? graph.nodes[edge.a === index ? edge.b : edge.a] : undefined;
        if (!edge || !other) continue;
        const dx = (other.x - node.x) / edge.length;
        const dz = (other.z - node.z) / edge.length;
        const toward = (dx * (near.x - node.x) + dz * (near.z - node.z)) / distance;
        if (toward > bestToward) {
          bestToward = toward;
          best = { x: node.x + dx * 9 - dz * LANE_OFFSET, z: node.z + dz * 9 + dx * LANE_OFFSET, heading: Math.atan2(dx, dz) };
        }
      }
      if (best && this.roomFor(best, world)) choices.push(best);
    });
    const spot = choices[Math.floor(this.random() * choices.length)];
    if (!spot) return false;
    this.add(new Officer(new THREE.Vector3(spot.x, 0.2, spot.z), spot.heading, spot, true, this.stagger()));
    return true;
  }

  private inView(point: GroundPoint, player: GroundPoint, world: PoliceWorld): boolean {
    const distance = Math.hypot(point.x - player.x, point.z - player.z);
    return distance < 40 || (distance < world.sight + 20 && world.clear(point.x, point.z, player.x, player.z));
  }

  private roomFor(point: GroundPoint, world: PoliceWorld): boolean {
    return world.traffic.every((vehicle) => Math.hypot(vehicle.x - point.x, vehicle.z - point.z) > CLEARANCE);
  }

  private add(officer: Officer) {
    this.officers.push(officer);
    this.group.add(officer.avatar.root);
    if (officer.car.object) this.group.add(officer.car.object);
  }

  /** Puts roadblocks up ahead of the player, or across the roads out of the search area, and lets their officers go once passed. */
  private keepRoadblocks(dt: number, target: PoliceTarget, search: SearchArea, world: PoliceWorld) {
    this.sinceRoadblock += dt;
    const { byLevel } = POLICE.roadblock;
    const wanted = this.level >= POLICE.roadblock.stars ? (byLevel[Math.min(this.level, byLevel.length - 1)] ?? 0) : 0;
    for (const block of [...this.roadblocks]) {
      block.age += dt;
      const distance = Math.hypot(target.x - block.x, target.z - block.z);
      if (wanted === 0 || distance > 320 || (block.age > POLICE.roadblock.life && distance > 120)) this.takeDown(block, target, world);
      else if (target.live && !target.vehicle && distance < 30) this.release(block);
      else if (distance < 20) block.engaged = true;
      else if (block.engaged && distance > 35) this.release(block);
    }
    if (this.roadblocks.length >= wanted || this.sinceRoadblock < POLICE.roadblock.gap) return;
    this.sinceRoadblock = this.raise(target, search, world) ? 0 : POLICE.roadblock.gap * 0.7;
  }

  /** Tries the crossings on the road ahead, or round the search area; true once one is up. */
  private raise(target: PoliceTarget, search: SearchArea, world: PoliceWorld): boolean {
    const { graph } = world;
    const roads: [GroundPoint, GroundPoint][] = [];
    if (target.live && target.vehicle && Math.hypot(target.vx, target.vz) > 6) {
      for (const crossing of roadsAhead(graph, target.x, target.z, target.vx, target.vz, 6)) {
        const before = graph.nodes[crossing.from];
        if (crossing.step >= 0 && crossing.distance >= POLICE.roadblock.near && crossing.distance <= POLICE.roadblock.far && before) roads.push([before, crossing]);
      }
    } else if (!target.live) {
      for (const exit of this.exits(search, world)) {
        const index = graph.nodes.indexOf(exit);
        let inward: GroundPoint | null = null;
        for (const link of graph.links[index] ?? []) {
          const edge = graph.edges[link];
          const other = edge ? graph.nodes[edge.a === index ? edge.b : edge.a] : undefined;
          if (other && (!inward || Math.hypot(other.x - search.x, other.z - search.z) < Math.hypot(inward.x - search.x, inward.z - search.z))) inward = other;
        }
        if (inward) roads.push([inward, exit]);
      }
    }
    for (const [from, to] of roads) {
      const layout = roadblockLayout(from, to);
      if (this.inView(layout, target, world) || this.roadblocks.some((block) => Math.hypot(block.x - layout.x, block.z - layout.z) < ROADBLOCK_APART)) continue;
      if (!layout.cars.every((car) => this.roomFor(car, world)) || !this.roomFor(layout.strip, world)) continue;
      const officers = layout.cars.map((car, n) => {
        const post = layout.posts[n] ?? car;
        const officer = new Officer(new THREE.Vector3(post.x, 0.2, post.z), car.heading + Math.PI, car, false, this.stagger());
        officer.state = 'onFoot';
        officer.post = post;
        this.add(officer);
        return officer;
      });
      const block = new Roadblock(layout.x, layout.z, layout.road, layout.strip, officers);
      this.roadblocks.push(block);
      this.group.add(block.strip.group);
      audio.play('pursuit.radio');
      return true;
    }
    return false;
  }

  /** The player got past or got out: the roadblock's officers join the chase and the spikes are picked up. */
  private release(block: Roadblock) {
    for (const officer of block.officers) {
      officer.post = null;
      officer.driver.replan();
    }
    this.drop(block);
  }

  /** No longer needed: its officers vanish if nobody would see it, or drive back to the station. */
  private takeDown(block: Roadblock, target: PoliceTarget, world: PoliceWorld) {
    const unseen = !this.inView(block, target, world);
    for (const officer of block.officers) {
      if (!this.officers.includes(officer)) continue;
      officer.post = null;
      if (unseen) this.remove(officer);
      else {
        officer.leaving = true;
        officer.driver.replan();
      }
    }
    this.drop(block);
  }

  private drop(block: Roadblock) {
    const index = this.roadblocks.indexOf(block);
    if (index >= 0) this.roadblocks.splice(index, 1);
    block.strip.dispose();
  }

  /** The helicopter comes at the top wanted level and follows the player, or sweeps the search area, until the level drops. */
  private fly(dt: number, target: PoliceTarget, search: SearchArea, world: PoliceWorld) {
    let helicopter = this.helicopter;
    if (!helicopter && this.level >= POLICE.helicopter.stars) {
      const { door } = this.station;
      const away = Math.hypot(door.x - target.x, door.z - target.z) || 1;
      const reach = Math.min(away, 160);
      helicopter = new Helicopter(target.x + ((door.x - target.x) / away) * reach, target.z + ((door.z - target.z) / away) * reach);
      this.helicopter = helicopter;
      this.group.add(helicopter.group);
    }
    if (!helicopter) return;
    if (this.level < POLICE.helicopter.stars) helicopter.leaving = true;
    let goal: GroundPoint = target;
    if (target.live) this.sweep = null;
    else {
      if (!this.sweep || Math.hypot(this.sweep.x - helicopter.x, this.sweep.z - helicopter.z) < 10) this.sweep = this.pointIn(search);
      goal = this.sweep;
    }
    helicopter.update(dt, goal, target, target.hidden, world.night);
    if (helicopter.gone) this.ground();
  }

  private ground() {
    this.helicopter?.dispose();
    this.helicopter = null;
    this.sweep = null;
  }

  /** The wanted level is gone: nobody new comes out, officers far off vanish and the rest drive away and vanish once out of reach. */
  standDown(x: number, z: number) {
    this.queued = 0;
    for (const block of [...this.roadblocks]) this.drop(block);
    for (const officer of [...this.officers]) {
      officer.post = null;
      if (Math.hypot(officer.x - x, officer.z - z) > 60 || officer.carDisabled) this.remove(officer);
      else {
        officer.leaving = true;
        officer.driver.replan();
      }
    }
    this.searches.clear();
    this.swept.clear();
    if (this.helicopter) this.helicopter.leaving = true;
    this.level = 0;
  }

  /** Takes everyone off the street at once, for jail and loading. */
  clear() {
    this.queued = 0;
    for (const block of [...this.roadblocks]) this.drop(block);
    for (const officer of [...this.officers]) this.remove(officer);
    this.searches.clear();
    this.swept.clear();
    this.goals.clear();
    this.ground();
    this.level = 0;
  }

  private remove(officer: Officer) {
    const index = this.officers.indexOf(officer);
    if (index >= 0) this.officers.splice(index, 1);
    this.searches.delete(officer);
    this.goals.delete(officer);
    officer.dispose();
  }
}
