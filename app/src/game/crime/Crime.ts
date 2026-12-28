import {
  ESCAPE_XP_PER_STAR,
  GETAWAY_CAR_SHARE,
  JEWELRY_ALARM,
  SHOT_HEAT,
  SKETCHY_SHOP,
  STOLEN_VEHICLE_VALUES,
  STORE_ITEMS,
  STREET_VEHICLES,
  WANTED_THRESHOLDS,
  bailFor,
  clearHeatPrice,
  cooledHeat,
  fenceXp,
  formatMoney,
  loseAfterSeconds,
  officersFor,
  policeResponseSeconds,
  wantedLevel,
  type CrimeState,
  type LootItem,
  type StreetVehicle,
} from '@owbs/shared';
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { LoopHandle } from '../audio/LoopHandle.js';
import { bake } from '../bake.js';
import type { BuildingRecord } from '../buildings/BuildingRecord.js';
import { hashString } from '../buildings/hash.js';
import { Decor } from '../city/Decor.js';
import { storefront } from '../city/exterior.js';
import type { City } from '../City.js';
import { createRandom } from '../random.js';
import { ENTER_REACH } from '../vehicles/Fleet.js';
import { distanceToRect } from '../vehicles/rectMath.js';
import { frameGroup, frameOf, toWorld } from '../buildings/frame.js';
import type { BuildingRegistry } from '../buildings/registry.js';
import { letteredSign, SignAtlas } from '../buildings/SignAtlas.js';
import type { ColliderGrid } from '../ColliderGrid.js';
import type { Pilot } from '../crash/Pilot.js';
import type { Economy } from '../Economy.js';
import { CURB_HEIGHT, LANE_OFFSET } from '../layout.js';
import type { GroundPoint } from '../navigation/GroundPoint.js';
import { buildRoadGraph, nearestOnRoad } from '../navigation/roads.js';
import type { RoadGraph } from '../navigation/RoadGraph.js';
import type { StoreView } from '../stores/StoreView.js';
import { RoadGraph as StreetGraph } from '../streets/RoadGraph.js';
import type { Area } from '../Area.js';
import type { Vehicle } from '../vehicles/Vehicle.js';
import type { PointOfInterest } from '../worldmap/PointOfInterest.js';
import type { CrimeAction } from './CrimeAction.js';
import type { CrimeScreen, CrimeView } from './CrimeView.js';
import { Getaway, getawaySpots } from './Getaway.js';
import { Gun } from './Gun.js';
import { clearLine } from './lineOfSight.js';
import { Police } from './Police.js';
import type { PoliceTarget } from './PoliceTarget.js';
import type { PoliceWorld } from './PoliceWorld.js';
import type { SearchArea } from './SearchArea.js';
import type { StationSpot } from './StationSpot.js';
import { Thieving } from './Thieving.js';
import type { WantedStatus } from './WantedStatus.js';
import { POLICE } from './tuning.js';

const DOOR_REACH = 2.2;
const SELL_REACH = 9;
const SELL_SPEED = 3;
/** A stolen car left this far behind is towed away. */
const TOW_DISTANCE = 140;
const STATION_PIN = '#3b6fe0';
const SHOP_PIN = '#8e5bc8';
const GETAWAY_PIN = '#5fb83f';
const JEWELRY = new Set(STORE_ITEMS.jewelry.map((item) => item.id));
/** Metres a second a car with shredded tyres loses each second over the speed it can still make. */
const FLAT_DRAG = 14;
const SPIKED_GRIP = 0.35;

function stars(level: number): string {
  return `${level} star${level === 1 ? '' : 's'}`;
}

/** What handing a car to the contact costs or pays once their fee is taken off its price: owed is what the player pays. */
function handOver(owed: number): string {
  if (owed > 0) return ` and pay ${formatMoney(owed)} more`;
  return owed < 0 ? ` for ${formatMoney(-owed)}` : '';
}

/** Where the player is this frame and what they are in, for the police and the phone. */
interface Whereabouts {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vehicle: Vehicle | null;
  /** The owned home the player is inside, or null. */
  home: string | null;
  /** True inside any building, where the helicopter cannot see. */
  indoors: boolean;
}

/**
 * Crime and the law: heat from what the player steals and from shooting at the police, the wanted level it sets and
 * how it cools off, the police force that answers it, the Sketchy Shop, the fixer on the home phone, the getaway
 * contact for players with no home, and the cell at the station.
 */
export class Crime {
  readonly group = new THREE.Group();
  readonly gun = new Gun();
  readonly thieving = new Thieving();
  /** Called when a crime screen should open. */
  onOpen: () => void = () => {};
  /** Called when the getaway pin comes or goes. */
  onPins: () => void = () => {};
  /** Set each frame: officers see less far at night. */
  night = false;
  heat = 0;
  loot: LootItem[] = [];
  ownsGun = false;
  jail: { bail: number; level: number } | null = null;
  private readonly police: Police | null;
  private readonly station: BuildingRecord | null;
  private readonly shop: BuildingRecord | null;
  private readonly spot: StationSpot | null;
  private readonly shopDoor: GroundPoint | null;
  /** Stolen cars nobody owns, with what each is worth; they are not saved. */
  private readonly loose = new Map<Vehicle, number>();
  /** Parked cars driven off the curb: still the fleet's, but stolen, with what they would sell for. */
  private readonly taken = new Map<Vehicle, number>();
  /** Takes a stolen parked car that was sold off the street for good. */
  onSoldParked: (vehicle: Vehicle) => void = () => {};
  private screen: CrimeScreen | null = null;
  private tip = 0;
  /** Seconds before the police answer a chase that started from no stars; until then nobody comes and the tip waits. */
  private response = 0;
  /** An alarm that went off while the police were still to respond, answered once they do. */
  private alarmCall = false;
  /** The stars the police were after the player with when they last lost them this chase, for the escape XP. */
  private escapedAt = 0;
  private sinceSeen = Infinity;
  /** Seconds since the police last knew where the player was, by sight or a tip; they lose the player and widen the search with it. */
  private sinceKnown = 0;
  /** Seconds lying low towards the next star coming off. */
  private cooling = 0;
  private readonly getaway: Getaway;
  private readonly known: GroundPoint = { x: 0, z: 0 };
  /** The middle of the search: the last known spot, creeping toward where the player really is. */
  private readonly center: GroundPoint = { x: 0, z: 0 };
  private watched: string | null = null;
  private wasHome: string | null = null;
  private tasing = -1;
  /** Seconds the jewelry store alarm still rings, and where. */
  private alarm = 0;
  private alarmSound: LoopHandle | null = null;
  private readonly here: GroundPoint = { x: 0, z: 0 };
  /** Cars that ran over a spike strip, with their damage then: a repair since fixes the tyres too. */
  private readonly flats = new WeakMap<Vehicle, number>();
  private graph: RoadGraph;
  private readonly world: PoliceWorld;

  constructor(
    registry: BuildingRegistry,
    private readonly economy: Economy,
    grid: ColliderGrid,
    private readonly announce: (text: string) => void,
    colliders: (x: number, z: number, reach: number) => THREE.Box3[],
    traffic: () => readonly Vehicle[],
    private readonly city: City,
    private readonly ownsHome: () => boolean,
  ) {
    this.station = registry.all.find((record) => record.role === 'police') ?? null;
    this.shop = registry.all.find((record) => record.role === 'sketchy') ?? null;
    this.graph = buildRoadGraph();
    this.spot = this.station ? stationSpot(this.station, this.graph) : null;
    this.shopDoor = this.shop ? toWorld(frameOf(this.shop.building), 0, -1.2) : null;
    this.police = this.spot ? new Police(this.spot) : null;
    const self = this;
    this.world = {
      colliders,
      surface: (x, z, limit) => city.garages.surface(x, z, limit),
      garageStep: (x, y, z, toX, toY, toZ) => city.garages.step(x, y, z, toX, toY, toZ),
      clear: (ax, az, bx, bz) => clearLine(grid, ax, az, bx, bz),
      get sight() {
        return self.night ? POLICE.nightSight : POLICE.sight;
      },
      get night() {
        return self.night;
      },
      get graph() {
        return self.graph;
      },
      get traffic() {
        return traffic();
      },
    };
    this.getaway = new Getaway(getawaySpots(registry.all, this.spot?.door ?? null));
    this.dress();
    if (this.police) this.group.add(this.police.group);
    this.group.add(this.gun.group, this.getaway.group);
  }

  /** Closes the roads the ballpark has grown over, as the city map does. */
  setBlocked(blocked: readonly Area[]) {
    this.graph = buildRoadGraph(blocked);
  }

  get level(): number {
    return wantedLevel(this.heat);
  }

  /** True while the player cannot move: tased on the ground or in a cell. */
  get frozen(): boolean {
    return this.tasing >= 0 || this.jail !== null;
  }

  get tased(): boolean {
    return this.tasing >= 0;
  }

  get shopping(): boolean {
    return this.screen !== null;
  }

  /** True while officers are out, so the gun has something to shoot at. */
  get policeOut(): boolean {
    return !!this.police?.active;
  }

  /** Police cars and stolen cars, for crashes, traffic and the minimap. */
  vehicles(): Vehicle[] {
    return [...(this.police?.cars() ?? []), ...this.loose.keys()];
  }

  pilots(): readonly Pilot[] {
    return this.police?.driven() ?? [];
  }

  /** Officers on foot, for the minimap. */
  officersOnFoot(): GroundPoint[] {
    return (this.police?.officers ?? []).filter((officer) => !officer.inCar).map((officer) => ({ x: officer.x, z: officer.z }));
  }

  isLoose(vehicle: Vehicle): boolean {
    return this.loose.has(vehicle);
  }

  isStolen(vehicle: Vehicle): boolean {
    return this.loose.has(vehicle) || this.taken.has(vehicle);
  }

  private valueOf(vehicle: Vehicle): number | undefined {
    return this.loose.get(vehicle) ?? this.taken.get(vehicle);
  }

  /** The stolen car out of traffic, a showroom or a tow truck whose cab the player is beside, to get back into. */
  nearestLoose(x: number, z: number, y: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestDistance = ENTER_REACH;
    for (const vehicle of this.loose.keys()) {
      if (Math.abs(vehicle.x - x) > 10 || Math.abs(vehicle.z - z) > 10 || Math.abs(vehicle.y - y) > 2 || vehicle.wrecked || vehicle.burning) continue;
      const distance = distanceToRect(vehicle.cabRect, x, z);
      if (distance < bestDistance) {
        best = vehicle;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Stolen cars nobody is driving, which a tow truck may take away. */
  idle(driving: Vehicle | null): Vehicle[] {
    return [...this.loose.keys()].filter((vehicle) => vehicle !== driving);
  }

  /** A stolen car is the player's now: it is no longer stolen, and one out of traffic or a showroom leaves the crime group. */
  clear(vehicle: Vehicle) {
    if (this.loose.delete(vehicle)) vehicle.object?.removeFromParent();
    this.taken.delete(vehicle);
  }

  /** A stolen car that left the world some other way, such as on a tow truck. */
  forget(vehicle: Vehicle) {
    if (this.loose.delete(vehicle)) vehicle.dispose();
    this.taken.delete(vehicle);
  }

  private commit(heat: number) {
    const before = this.level;
    this.heat += heat;
    this.tip = POLICE.tipSeconds;
    this.cooling = 0;
    if (before === 0 && this.level > 0 && this.police) this.response = policeResponseSeconds(this.thieving.level);
    if (this.level <= before) return;
    const officers = officersFor(this.level);
    const delay = this.response > 0 ? ` in ${Math.ceil(this.response)} s` : '';
    this.announce(`Wanted: ${stars(this.level)}. ${officers === 1 ? 'An officer is' : `${officers} officers are`} on the way${delay}`);
  }

  /** Something taken off a store shelf: it goes in the pockets and its shelf price goes on the heat, more for jewelry. */
  shoplift(item: LootItem) {
    if (this.jail) return;
    this.loot.push({ ...item });
    this.announce(`Stole the ${item.name.toLowerCase()}`);
    if (JEWELRY.has(item.id)) this.raiseAlarm(item.value);
    else this.commit(item.value);
  }

  /** A jewelry store's alarm: the piece counts several times over, the wanted level jumps and nearby patrols answer at once. */
  private raiseAlarm(value: number) {
    const heat = value * JEWELRY_ALARM.heatMultiplier;
    const floor = WANTED_THRESHOLDS[JEWELRY_ALARM.minimumLevel - 1] ?? 0;
    this.commit(Math.max(heat, floor - this.heat));
    this.tip = Math.max(this.tip, POLICE.alarm.tipSeconds);
    if (this.alarm <= 0) {
      this.announce('The alarm is going off. Police are on their way');
      if (this.response > 0) this.alarmCall = true;
      else this.answerAlarm();
      this.alarmSound?.stop();
      this.alarmSound = audio.loop('pursuit.alarm', { at: { x: this.here.x, z: this.here.z } });
    }
    this.alarm = POLICE.alarm.rings;
  }

  private answerAlarm() {
    this.police?.call(officersFor(this.level), this.here.x, this.here.z, this.level);
    this.police?.rush(POLICE.alarm.units, this.here, this.world);
  }

  /** The response delay is over: officers come out, the tip starts and an alarm waiting on them gets its patrols. */
  private respond() {
    audio.play('pursuit.radio');
    this.announce('Dispatch has the call: the police are responding');
    if (this.alarmCall) this.answerAlarm();
    this.alarmCall = false;
  }

  private silenceAlarm() {
    this.alarm = 0;
    this.alarmSound?.stop(0.6);
    this.alarmSound = null;
  }

  /** A car taken from a showroom or out of traffic: it is the player's to drive and sell, and its value goes on the heat. */
  stealCar(vehicle: Vehicle, value: number) {
    this.loose.set(vehicle, value);
    if (vehicle.object) this.group.add(vehicle.object);
    this.commit(value);
  }

  /** A parked car driven off the curb: it is not the player's, so its street value goes on the heat. */
  takeParked(vehicle: Vehicle, value: number) {
    this.taken.set(vehicle, value);
    this.announce(`Stole the ${vehicle.spec.name.toLowerCase()}`);
    this.commit(value);
  }

  /** Marks a parked car a save remembers as stolen again, without new heat. */
  markTaken(vehicle: Vehicle) {
    this.taken.set(vehicle, this.streetValue(vehicle));
  }

  /** What a street vehicle taken out of traffic or off the curb is worth. */
  streetValue(vehicle: Vehicle): number {
    const kind = STREET_VEHICLES.find((street) => street === vehicle.spec.kind) as StreetVehicle | undefined;
    return kind ? STOLEN_VEHICLE_VALUES[kind] : STOLEN_VEHICLE_VALUES.sedan;
  }

  /** Steps the police; returns true the moment a tased player is arrested. */
  update(dt: number, me: Whereabouts): boolean {
    this.gun.update(dt);
    this.here.x = me.x;
    this.here.z = me.z;
    if (this.alarm > 0) {
      this.alarm -= dt;
      if (this.alarm <= 0) this.silenceAlarm();
    }
    const police = this.police;
    if (!police || this.jail) return false;
    if (this.tasing >= 0) {
      this.tasing += dt;
      return this.tasing >= POLICE.taseFreeze;
    }
    if (this.response > 0) {
      this.response = Math.max(0, this.response - dt);
      if (this.response === 0) this.respond();
    }
    const waiting = this.response > 0;
    if (!waiting) this.tip = Math.max(0, this.tip - dt);
    const seeing = !waiting && police.seeing;
    this.sinceSeen = seeing ? 0 : this.sinceSeen + dt;
    const live = !waiting && (seeing || this.tip > 0);
    this.sinceKnown = live || waiting ? 0 : this.sinceKnown + dt;
    if (live) {
      this.known.x = this.center.x = me.x;
      this.known.z = this.center.z = me.z;
    } else if (!waiting && this.level > 0) this.creep(dt, me.x, me.z);
    if (me.home && me.home !== this.wasHome && this.level > 0 && !waiting && (this.sinceSeen < POLICE.seenGoingIn || this.tip > 0)) this.watched = me.home;
    if (this.watched && me.home !== this.watched && this.lost) this.watched = null;
    this.wasHome = me.home;
    if (this.level > this.escapedAt && this.lost) {
      this.thieving.gain(ESCAPE_XP_PER_STAR * (this.level - this.escapedAt));
      this.escapedAt = this.level;
    }
    this.coolOff(dt, me.x, me.z);
    this.showGetaway(me.x, me.z);
    if (this.level > 0 && !waiting) police.call(officersFor(this.level), me.x, me.z, this.level);
    if (police.active) {
      const target: PoliceTarget = { x: me.x, y: me.y, z: me.z, vx: me.vx, vz: me.vz, vehicle: me.vehicle, live, hidden: me.indoors || me.home !== null };
      if (police.update(dt, target, this.search(), this.world) && !me.vehicle) {
        this.tasing = 0;
        audio.play('police.taser');
        this.announce('Tased!');
      }
    }
    if (me.vehicle) this.tyres(dt, me.vehicle, police);
    for (const [vehicle] of this.loose) {
      if (vehicle === me.vehicle || Math.hypot(vehicle.x - me.x, vehicle.z - me.z) < TOW_DISTANCE) continue;
      this.loose.delete(vehicle);
      vehicle.dispose();
    }
    this.getaway.update(dt);
    return false;
  }

  /** Spike strips shred the tyres: a hit, a slide and a lower top speed until the car is repaired. */
  private tyres(dt: number, vehicle: Vehicle, police: Police) {
    const strip = police.spikes(vehicle);
    if (strip) {
      vehicle.damage = Math.max(vehicle.damage, Math.min(95, vehicle.damage + POLICE.roadblock.spikeDamage));
      vehicle.traction = Math.min(vehicle.traction, SPIKED_GRIP);
      this.flats.set(vehicle, vehicle.damage);
      audio.play('pursuit.spikes', { at: strip });
      this.announce('Spike strip! Your tyres are shredded');
    }
    const spiked = this.flats.get(vehicle);
    if (spiked === undefined) return;
    if (vehicle.damage < spiked - 1) {
      this.flats.delete(vehicle);
      return;
    }
    const cap = vehicle.spec.maxSpeed * POLICE.roadblock.flatSpeed;
    if (vehicle.speed > cap) vehicle.speed = Math.max(cap, vehicle.speed - FLAT_DRAG * dt);
  }

  /** Seconds out of sight before the police lose the player, shorter the higher the Thieving level. */
  private get loseAfter(): number {
    return loseAfterSeconds(this.thieving.level);
  }

  private get lost(): boolean {
    return this.response <= 0 && this.tip <= 0 && this.sinceKnown >= this.loseAfter;
  }

  private get coolSeconds(): number {
    const steps = POLICE.coolOff;
    return steps[Math.min(steps.length, this.level) - 1] ?? steps[steps.length - 1] ?? 60;
  }

  /** While lost, a star comes off every coolSeconds; the last one sends the police home. */
  private coolOff(dt: number, x: number, z: number) {
    if (this.level === 0 || !this.lost) {
      this.cooling = 0;
      return;
    }
    this.cooling += dt;
    if (this.cooling < this.coolSeconds) return;
    this.cooling = 0;
    this.heat = cooledHeat(this.heat);
    if (this.level > 0) {
      audio.play('police.coolOff');
      this.announce(`The heat is cooling off: down to ${stars(this.level)}`);
      return;
    }
    this.clearHeat();
    this.police?.standDown(x, z);
    audio.play('police.clear');
    this.announce('The heat is off. Nobody is looking for you now');
  }

  /** Opens the getaway spot nearest the player once a player with no home has lost the police, and closes it otherwise. */
  private showGetaway(x: number, z: number) {
    const wanted = this.level > 0 && this.lost && !this.ownsHome();
    if (wanted && this.getaway.open(x, z)) {
      this.onPins();
      audio.play('police.getaway');
      this.announce('You lost them. A contact can make this go away: the getaway spot is on your map');
    } else if (!wanted && this.getaway.close()) this.onPins();
  }

  /** The search's middle creeps toward the player, faster at more stars, but never right onto them. */
  private creep(dt: number, x: number, z: number) {
    const { drift, closest } = POLICE.search;
    const dx = x - this.center.x;
    const dz = z - this.center.z;
    const away = Math.hypot(dx, dz);
    const step = Math.min(away - closest, (drift[Math.min(drift.length, this.level) - 1] ?? 0) * dt);
    if (step <= 0) return;
    this.center.x += (dx / away) * step;
    this.center.z += (dz / away) * step;
  }

  /** Where the police look: round the creeping center, wider the longer they have not known where the player is. */
  private search(): SearchArea {
    const { start, growth, max } = POLICE.search;
    return { x: this.center.x, z: this.center.z, radius: Math.min(max, start + growth * this.sinceKnown) };
  }

  /** The search area for the minimap, only while officers are out looking for a player they have lost sight of. */
  searchArea(): SearchArea | null {
    const police = this.police;
    if (!police?.active || this.jail || this.level === 0 || this.response > 0 || police.seeing || this.tip > 0) return null;
    return this.search();
  }

  status(): WantedStatus | null {
    const none = { lieLow: 0, coolIn: 0, respondIn: 0 };
    if (this.jail) return { ...none, level: this.jail.level, state: 'jail' };
    const level = this.level;
    if (level === 0) return null;
    if (this.tasing >= 0) return { ...none, level, state: 'tased' };
    if (this.response > 0) return { ...none, level, state: 'responding', respondIn: Math.ceil(this.response) };
    const seen = this.police?.seeing || this.tip > 0;
    if (seen) return { ...none, level, state: 'spotted' };
    if (this.lost) return { ...none, level, state: 'cooling', coolIn: Math.max(1, Math.ceil(this.coolSeconds - this.cooling)) };
    return { ...none, level, state: this.watched ? 'watched' : 'searching', lieLow: Math.ceil(this.loseAfter - this.sinceKnown) };
  }

  /** Fires the gun from the player along a ground direction; a hit knocks an officer down or damages their car. */
  shoot(from: THREE.Vector3, dx: number, dz: number) {
    const police = this.police;
    if (!police || !this.gun.ready) return;
    const hit = this.gun.fire(from, dx, dz, police.officers, this.world.clear);
    if (!hit) return;
    if (hit.car) {
      hit.officer.hits++;
      hit.officer.car.damage = Math.min(95, hit.officer.car.damage + POLICE.carDamagePerShot);
      if (hit.officer.carDisabled) this.announce('Police car disabled');
    } else hit.officer.knockDown();
    this.commit(SHOT_HEAT);
  }

  /** Taken in: the heat and stolen goods are gone and bail is a share of the money in hand. Returns where the cell is. */
  arrest(): THREE.Vector3 | null {
    const level = Math.max(1, this.level);
    this.jail = { bail: bailFor(level, this.economy.money), level };
    this.tasing = -1;
    this.clearHeat();
    this.police?.clear();
    this.loot = [];
    audio.play('police.cuffs');
    audio.play('police.cellDoor', { delay: 0.9 });
    this.open('jail');
    return this.cell();
  }

  /** Where the player waits in jail and walks out once bail is paid: just outside the station door. */
  cell(): THREE.Vector3 | null {
    const door = this.spot?.door;
    return door ? new THREE.Vector3(door.x, CURB_HEIGHT, door.z) : null;
  }

  get cellHeading(): number {
    return this.spot?.heading ?? 0;
  }

  private clearHeat() {
    this.silenceAlarm();
    this.heat = 0;
    this.tip = 0;
    this.response = 0;
    this.alarmCall = false;
    this.escapedAt = 0;
    this.sinceSeen = Infinity;
    this.cooling = 0;
    this.watched = null;
    if (this.getaway.close()) this.onPins();
  }

  /** The heat is gone for good: the officers still out drive off. */
  private vanish(x: number, z: number, text: string) {
    this.clearHeat();
    this.police?.standDown(x, z);
    audio.play('police.clear');
    this.announce(text);
  }

  /** Drops every officer and stolen car, for a load. */
  reset() {
    this.police?.clear();
    for (const vehicle of this.loose.keys()) vehicle.dispose();
    this.loose.clear();
    this.taken.clear();
    this.tasing = -1;
  }

  /**
   * The getaway contact, the Sketchy Shop's door on foot, selling a stolen car at it, and paying bail in jail.
   * Returns the prompt and any stolen car handed over, which the caller gets the player out of and passes to sellCar.
   */
  offer(position: THREE.Vector3, driving: Vehicle | null, interact: boolean): { prompt: string; used: boolean; sold: Vehicle | null } {
    const result = { prompt: '', used: false, sold: null as Vehicle | null };
    if (this.jail) {
      result.prompt = `E  Pay bail of ${formatMoney(this.jail.bail)}`;
      if (interact) {
        result.used = true;
        this.open('jail');
      }
      return result;
    }
    if (this.getaway.reaches(position.x, position.z, !!driving) && (!driving || Math.abs(driving.speed) <= SELL_SPEED)) {
      const value = driving ? this.valueOf(driving) : undefined;
      const price = clearHeatPrice(this.level);
      const owed = value === undefined ? price : price - Math.round(value * GETAWAY_CAR_SHARE);
      result.prompt = driving && value !== undefined ? `E  Hand the stolen ${driving.spec.name} to the contact${handOver(owed)} and lose the heat` : `E  Pay the contact ${formatMoney(price)} to make the police forget you (${stars(this.level)})`;
      if (!interact) return result;
      result.used = true;
      if (owed > this.economy.money) {
        audio.play('ui.denied');
        this.announce(`The contact wants ${formatMoney(owed)} to clear ${stars(this.level)}. You have ${formatMoney(Math.max(0, this.economy.money))}`);
      } else if (driving && value !== undefined) result.sold = driving;
      else {
        this.economy.money -= price;
        this.vanish(position.x, position.z, `The contact took ${formatMoney(price)} and made a few calls. Nobody is looking for you now`);
      }
      return result;
    }
    const door = this.shopDoor;
    if (!door) return result;
    if (driving) {
      const value = this.valueOf(driving);
      if (value === undefined || Math.hypot(driving.x - door.x, driving.z - door.z) > SELL_REACH || Math.abs(driving.speed) > SELL_SPEED) return result;
      const pay = Math.round(value * SKETCHY_SHOP.carShare);
      result.prompt = `E  Sell the stolen ${driving.spec.name} for ${formatMoney(pay)}`;
      if (interact) {
        result.used = true;
        result.sold = driving;
      }
      return result;
    }
    if (Math.hypot(position.x - door.x, position.z - door.z) > DOOR_REACH) return result;
    result.prompt = 'E  Sketchy Shop: sell stolen goods or buy a gun';
    if (interact) {
      result.used = true;
      this.open('sketchy');
    }
    return result;
  }

  /** Pays out for a stolen car the player has just stepped out of and takes it away; the getaway contact also clears the heat. */
  sellCar(vehicle: Vehicle) {
    const value = this.valueOf(vehicle);
    if (value === undefined) return;
    const getaway = this.getaway.reaches(vehicle.x, vehicle.z, true);
    const fee = getaway ? clearHeatPrice(this.level) : 0;
    const pay = Math.round(value * (getaway ? GETAWAY_CAR_SHARE : SKETCHY_SHOP.carShare)) - fee;
    if (pay < 0 && -pay > this.economy.money) return;
    this.economy.money += pay;
    this.thieving.gain(fenceXp(value));
    if (this.loose.delete(vehicle)) vehicle.dispose();
    else if (this.taken.delete(vehicle)) this.onSoldParked(vehicle);
    if (getaway) this.vanish(vehicle.x, vehicle.z, `The contact took the ${vehicle.spec.name}${pay > 0 ? `, paid you ${formatMoney(pay)}` : pay < 0 ? ` and ${formatMoney(-pay)}` : ''} and made a few calls. Nobody is looking for you now`);
    else this.announce(`Sold the ${vehicle.spec.name} for ${formatMoney(pay)}. No questions asked`);
  }

  openPhone() {
    this.open('phone');
  }

  private open(screen: CrimeScreen) {
    this.screen = screen;
    this.onOpen();
  }

  close() {
    this.screen = null;
  }

  private phoneReason(): string {
    if (this.level === 0) return 'Nobody is after you. The fixer only takes calls when the police are';
    if (this.response > 0) return 'The police have not even turned up yet. They have to lose you before the fixer can help';
    if (this.watched) return 'The police saw you come in here. Get out and lose them before you call';
    if (this.police?.seeing) return 'An officer can see you. Lose them first';
    if (this.tip > 0) return 'Witnesses are still telling the police where you are. Lie low first';
    if (!this.lost) return `Lie low a little longer: ${Math.ceil(this.loseAfter - this.sinceKnown)} more seconds out of sight`;
    return '';
  }

  view(): StoreView | null {
    const screen = this.screen;
    if (!screen) return null;
    const money = this.economy.money;
    const grouped = new Map<string, { id: string; name: string; count: number; offer: number }>();
    for (const item of this.loot) {
      const offer = Math.round(item.value * SKETCHY_SHOP.itemShare);
      const row = grouped.get(item.id);
      if (row) {
        row.count++;
        row.offer += offer;
      } else grouped.set(item.id, { id: item.id, name: item.name, count: 1, offer });
    }
    const crime: CrimeView = {
      screen,
      level: this.jail?.level ?? this.level,
      loot: [...grouped.values()],
      lootTotal: this.loot.reduce((sum, item) => sum + Math.round(item.value * SKETCHY_SHOP.itemShare), 0),
      itemShare: SKETCHY_SHOP.itemShare,
      carShare: SKETCHY_SHOP.carShare,
      gun: this.ownsGun,
      gunPrice: SKETCHY_SHOP.gunPrice,
      reason: this.phoneReason(),
      bail: this.jail?.bail ?? 0,
      clearPrice: clearHeatPrice(this.level),
    };
    const titles: Record<CrimeScreen, [string, string]> = {
      sketchy: ['Sketchy Shop', 'Stolen goods bought, no questions asked'],
      phone: ['Your phone', 'Pay the fixer to make the police forget about you'],
      jail: ['Police station', 'You are in a cell until bail is paid'],
    };
    const [title, subtitle] = titles[screen];
    return { title, subtitle, plotNote: '', money, store: null, home: null, items: [], floors: [], car: null, repair: null, rebuild: [], garage: null, job: null, barber: false, crime };
  }

  /** Does what a crime screen asked; close is true when the screen should shut. */
  act(action: CrimeAction, position: THREE.Vector3): { note: string; close: boolean } {
    const note = (text: string, close = false) => ({ note: text, close });
    switch (action.kind) {
      case 'sellLoot': {
        const index = this.loot.findIndex((item) => item.id === action.id);
        const item = this.loot[index];
        if (!item) return note('Nothing like that to sell');
        const pay = Math.round(item.value * SKETCHY_SHOP.itemShare);
        this.loot.splice(index, 1);
        this.economy.money += pay;
        this.thieving.gain(fenceXp(item.value));
        return note(`Sold the ${item.name.toLowerCase()} for ${formatMoney(pay)}`);
      }
      case 'sellAllLoot': {
        if (!this.loot.length) return note('Your pockets are empty');
        const pay = this.loot.reduce((sum, item) => sum + Math.round(item.value * SKETCHY_SHOP.itemShare), 0);
        const count = this.loot.length;
        this.thieving.gain(this.loot.reduce((sum, item) => sum + fenceXp(item.value), 0));
        this.loot = [];
        this.economy.money += pay;
        return note(`Sold ${count} item${count === 1 ? '' : 's'} for ${formatMoney(pay)}`);
      }
      case 'buyGun': {
        if (this.ownsGun) return note('You already have one');
        if (!this.economy.spend(SKETCHY_SHOP.gunPrice)) return note(`You need ${formatMoney(SKETCHY_SHOP.gunPrice)} for the gun`);
        this.ownsGun = true;
        this.announce('Bought a gun. It only comes out while the police are after you');
        return note('');
      }
      case 'callFixer': {
        const reason = this.phoneReason();
        if (reason) return note(reason);
        const price = clearHeatPrice(this.level);
        if (!this.economy.spend(price)) return note(`You need ${formatMoney(price)} for the fixer to clear ${stars(this.level)}`);
        this.vanish(position.x, position.z, `The fixer took ${formatMoney(price)} and made a few calls. Nobody is looking for you now`);
        return note('', true);
      }
      case 'payBail': {
        const jail = this.jail;
        if (!jail) return note('You are not in jail');
        this.economy.money -= Math.min(jail.bail, Math.max(0, this.economy.money));
        this.jail = null;
        audio.play('police.cellOpen');
        this.announce(`Paid ${formatMoney(jail.bail)} bail. You are free to go`);
        return note('', true);
      }
    }
  }

  state(): CrimeState {
    return { heat: this.heat, loot: this.loot.map((item) => ({ ...item })), gun: this.ownsGun, jail: this.jail ? { ...this.jail } : null };
  }

  restore(saved: CrimeState) {
    this.heat = saved.heat;
    this.loot = saved.loot.map((item) => ({ ...item }));
    this.ownsGun = saved.gun;
    this.jail = saved.jail ? { ...saved.jail } : null;
    this.response = 0;
    this.alarmCall = false;
    this.escapedAt = 0;
    if (this.heat > 0) this.tip = POLICE.tipSeconds;
    if (this.jail) this.screen = 'jail';
  }

  /** Dots on the minimap at the station and the shop doors, and at the getaway spot while it is open. */
  pins(): { x: number; z: number; color: string }[] {
    const pins: { x: number; z: number; color: string }[] = [];
    if (this.spot) pins.push({ x: this.spot.door.x, z: this.spot.door.z, color: STATION_PIN });
    if (this.shopDoor) pins.push({ x: this.shopDoor.x, z: this.shopDoor.z, color: SHOP_PIN });
    const getaway = this.getaway.active;
    if (getaway) pins.push({ x: getaway.x, z: getaway.z, color: GETAWAY_PIN });
    return pins;
  }

  /** The station door, the Sketchy Shop's door and every getaway spot, for other places to keep clear of. */
  landmarks(): GroundPoint[] {
    return [...(this.spot ? [this.spot.door] : []), ...(this.shopDoor ? [this.shopDoor] : []), ...this.getaway.spots];
  }

  points(): PointOfInterest[] {
    const points: PointOfInterest[] = [];
    if (this.spot) points.push({ id: 'policeStation', kind: 'policeStation', label: 'Police station', detail: 'Officers come out of here, and so do you after bail', x: this.spot.door.x, z: this.spot.door.z });
    if (this.shopDoor) points.push({ id: 'sketchyShop', kind: 'sketchyShop', label: 'Sketchy Shop', detail: 'Sells a gun, buys stolen goods and stolen cars', x: this.shopDoor.x, z: this.shopDoor.z });
    const getaway = this.getaway.active;
    if (getaway) points.push({ id: 'getaway', kind: 'getaway', label: 'Getaway spot', detail: 'A contact here makes the police forget you, for a price', x: getaway.x, z: getaway.z });
    return points;
  }

  /** Signs and a door on the two plain buildings, which stay the city's solid boxes. */
  private dress() {
    const atlas = new SignAtlas(2);
    const dressing = new THREE.Group();
    for (const [record, text, plate] of [
      [this.station, 'Police', '#1d3f8f'],
      [this.shop, 'Sketchy Shop', '#4b2a6b'],
    ] as const) {
      if (!record) continue;
      const frame = frameOf(record.building);
      const front = frameGroup(frame);
      const sign = atlas.sign(Math.min(frame.width - 1.5, 6), 1.3, letteredSign(text, plate, '#ffffff'));
      if (sign) {
        sign.position.set(0, frame.base + 3.7, -0.04);
        sign.rotation.y = Math.PI;
        front.add(sign);
      }
      const door = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.6 }));
      door.position.set(0, frame.base + 1.3, -0.03);
      door.rotation.y = Math.PI;
      front.add(door);
      this.city.clearEntrance(record.id);
      const decor = new Decor();
      const look = createRandom(hashString(`${this.city.design.buildingSalt}:${record.id}:front`));
      storefront(decor, look, { width: frame.width, base: frame.base, door: { width: 2.2, height: 2.6 }, color: plate, sign: frame.base + 3.05, awning: !this.city.hasAwning(record.id), frame: true });
      dressing.add(frameGroup(frame).add(...decor.meshes(this.city.decorMaterial, this.city.lampMaterial)));
      this.group.add(front);
    }
    bake(dressing);
    this.group.add(dressing);
  }
}

/** The curb lane in front of the door; a side door uses the right-hand lane of the nearest road. */
function stationSpot(record: BuildingRecord, graph: RoadGraph): StationSpot {
  const frame = frameOf(record.building);
  const door = toWorld(frame, 0, -1.2);
  const spot = { door: { x: door.x, z: door.z }, heading: frame.heading + Math.PI };
  const curb = new StreetGraph().curb(record.building);
  if (curb) return { ...spot, curb: { x: curb.x, z: curb.z, heading: curb.heading } };
  const road = nearestOnRoad(graph, door.x, door.z);
  const edge = road ? graph.edges[road.edge] : undefined;
  const a = edge ? graph.nodes[edge.a] : undefined;
  const b = edge ? graph.nodes[edge.b] : undefined;
  if (!road || !a || !b) return { ...spot, curb: { x: door.x, z: door.z, heading: 0 } };
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const dx = (b.x - a.x) / length;
  const dz = (b.z - a.z) / length;
  return { ...spot, curb: { x: road.x - dz * LANE_OFFSET, z: road.z + dx * LANE_OFFSET, heading: Math.atan2(dx, dz) } };
}
