import { HOME_TIERS, HOME_TIER_SPECS, formatMoney, homeTierPrice, type HomeTier, type HomesState, type OwnedHome, type Plot } from '@owbs/shared';
import * as THREE from 'three';
import type { Area } from '../Area.js';
import { bake } from '../bake.js';
import type { BuildingPlan } from '../buildings/BuildingPlan.js';
import type { BuildingRecord } from '../buildings/BuildingRecord.js';
import { buildFloorStructure } from '../buildings/floorStructure.js';
import { localBox, toLocal, toWorld } from '../buildings/frame.js';
import type { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import type { BuildingRegistry } from '../buildings/registry.js';
import type { SignAtlas } from '../buildings/SignAtlas.js';
import type { City } from '../City.js';
import type { ColliderGrid } from '../ColliderGrid.js';
import type { Economy } from '../Economy.js';
import type { Fleet } from '../vehicles/Fleet.js';
import type { Vehicle } from '../vehicles/Vehicle.js';
import type { PointOfInterest } from '../worldmap/PointOfInterest.js';
import { dressHomeGarage, dressHomeLiving } from './dressHome.js';
import { GarageDoor } from './GarageDoor.js';
import { HOME_LOOKS } from './homeLooks.js';
import { buildHomeShell } from './homeShell.js';
import type { HomePlan } from './HomePlan.js';
import type { HomeView } from './HomeView.js';
import type { LivingLayout } from './LivingLayout.js';
import { planHome } from './planHome.js';
import { planLiving } from './planLiving.js';

const OFFER_REACH = 1.6;
const BED_REACH = 0.8;
const PHONE_REACH = 1.2;
const DOOR_OPEN = 14;
/** Out from the door face across the pavement and the curb lane, kept clear so a car can turn in. */
const DRIVEWAY = 9;
const PIN = '#3a9ad9';

function tierIndex(tier: HomeTier): number {
  return HOME_TIERS.indexOf(tier);
}

function areaOf(box: THREE.Box3): Area {
  return { x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z };
}

/**
 * Every building that is not a store can be bought as a home. A home stays the city's solid box until it is bought;
 * then it opens like a store building, with a garage you drive into on the ground floor and a living room above.
 */
export class Homes {
  readonly group = new THREE.Group();
  /** The owned homes' buildings, for Downtown to stream and locate like any enterable building. */
  readonly buildings: BuildingPlan[] = [];
  /** Bumps whenever a home is bought or upgraded, so maps and pins can redraw. */
  revision = 0;
  private candidates: BuildingRecord[];
  private readonly planned = new Map<string, HomePlan>();
  private readonly byBuilding = new Map<BuildingPlan, HomePlan>();
  private readonly owned = new Map<string, OwnedHome>();
  private readonly doors = new Map<string, GarageDoor>();
  private readonly layouts = new Map<string, LivingLayout>();
  private shells: THREE.Group | null = null;
  private shellColliders: THREE.Box3[] = [];

  constructor(
    registry: BuildingRegistry,
    private readonly city: City,
    private readonly grid: ColliderGrid,
    private readonly fleet: Fleet,
    private readonly economy: Economy,
    private readonly announce: (text: string) => void,
  ) {
    this.candidates = registry.all.filter((record) => record.usable && record.role === 'plain');
  }

  private home(record: BuildingRecord): HomePlan {
    let home = this.planned.get(record.id);
    if (!home) {
      home = planHome(record);
      this.planned.set(record.id, home);
    }
    return home;
  }

  private byId(id: string): HomePlan | null {
    const record = this.candidates.find((candidate) => candidate.id === id);
    return record ? this.home(record) : null;
  }

  homeOf(plan: BuildingPlan): HomePlan | null {
    return this.byBuilding.get(plan) ?? null;
  }

  tier(home: HomePlan): HomeTier {
    return this.owned.get(home.id)?.tier ?? 'starter';
  }

  /** The keypad of an owned home or the front door of one for sale, within reach of the player outside it. */
  offer(position: THREE.Vector3): { home: HomePlan; owned: boolean } | null {
    for (const record of this.candidates) {
      const owned = this.owned.has(record.id);
      const door = record.building.door;
      if (Math.abs(door.x - position.x) > 6 || Math.abs(door.z - position.z) > 6) continue;
      const home = this.home(record);
      const at = owned ? toWorld(home.plan.frame, home.panel.s, home.panel.v) : door;
      if (Math.hypot(at.x - position.x, at.z - position.z) < OFFER_REACH && Math.abs(position.y - home.plan.frame.base) < 1.5) return { home, owned };
    }
    return null;
  }

  /** True when the player stands by the bed on the floor of the home that is loaded. */
  atBed(home: HomePlan, floor: number, s: number, v: number): boolean {
    if (floor !== 1 || !this.owned.has(home.id)) return false;
    const bed = this.layout(home).bed;
    return s > bed.s0 - BED_REACH && s < bed.s1 + BED_REACH && v < bed.v1 + BED_REACH;
  }

  /** True when the player stands by the phone on the coffee table of the home that is loaded. */
  atPhone(home: HomePlan, floor: number, s: number, v: number): boolean {
    if (floor !== 1 || !this.owned.has(home.id)) return false;
    const table = this.layout(home).table;
    return Math.hypot(s - (table.s0 + table.s1) / 2, v - (table.v0 + table.v1) / 2) < PHONE_REACH;
  }

  private layout(home: HomePlan): LivingLayout {
    const tier = this.tier(home);
    const key = `${home.id}:${tier}`;
    let layout = this.layouts.get(key);
    if (!layout) {
      layout = planLiving(home.living, HOME_LOOKS[tier]);
      this.layouts.set(key, layout);
    }
    return layout;
  }

  /** A string that changes when the loaded floor of a home must be built again. */
  look(home: HomePlan): string {
    return `home:${this.tier(home)}`;
  }

  dress(builder: InteriorBuilder, home: HomePlan, floor: number, atlas: SignAtlas) {
    const layout = home.plan.floors[floor];
    if (!layout) return;
    const tier = this.tier(home);
    const look = HOME_LOOKS[tier];
    buildFloorStructure(builder, home.plan, layout, atlas, home.ceilings[floor === 0 ? 0 : 1]);
    if (floor === 0) dressHomeGarage(builder, home, look, this.spots(home));
    else dressHomeLiving(builder, home, look, this.layout(home));
  }

  private spots(home: HomePlan): number {
    return Math.min(home.spots.length, HOME_TIER_SPECS[this.tier(home)].spots);
  }

  floorLabel(floor: number): string {
    return floor === 0 ? 'Garage' : 'Living room';
  }

  update(dt: number, position: THREE.Vector3) {
    for (const home of this.byBuilding.values()) {
      const door = this.doors.get(home.id);
      const { x, z } = home.plan.frame;
      door?.update(dt, Math.hypot(x - position.x, z - position.z) < DOOR_OPEN);
    }
  }

  buy(id: string): string {
    const home = this.byId(id);
    if (!home) return 'This building is not for sale';
    if (this.owned.has(id)) return 'You already own this home';
    if (!this.economy.spend(home.price)) return `You need ${formatMoney(home.price)} for this home`;
    this.owned.set(id, { id, tier: 'starter', spent: home.price });
    this.open(home);
    this.rebuildShells();
    this.revision++;
    this.announce(`${home.address} is yours. The garage door opens as you come near`);
    return '';
  }

  upgrade(id: string): string {
    const owned = this.owned.get(id);
    const home = this.byId(id);
    if (!owned || !home) return 'Buy the home first';
    const next = HOME_TIERS[tierIndex(owned.tier) + 1];
    if (!next) return 'This home is as good as it gets';
    const price = homeTierPrice(home.price, next);
    if (!this.economy.spend(price)) return `You need ${formatMoney(price)} for the ${HOME_TIER_SPECS[next].name} upgrade`;
    owned.tier = next;
    owned.spent += price;
    this.doors.get(id)?.restyle(HOME_LOOKS[next]);
    this.revision++;
    this.announce(`${home.address} is now ${HOME_TIER_SPECS[next].name}`);
    return '';
  }

  /** Sells an owned home back for everything spent on it and puts the city's box back; its garage has to be empty. */
  sell(id: string): string {
    const owned = this.owned.get(id);
    const home = this.byId(id);
    if (!owned || !home) return 'You do not own this home';
    const parked = this.parked(home);
    if (parked.length) return `Drive the ${parked.join(', ')} out of the garage first`;
    this.owned.delete(id);
    this.close(home);
    this.rebuildShells();
    this.revision++;
    this.economy.money += owned.spent;
    this.announce(`Sold ${home.address} for ${formatMoney(owned.spent)}`);
    return '';
  }

  get ownsAny(): boolean {
    return this.owned.size > 0;
  }

  /** The addresses of the homes the player owns on a plot. */
  ownedOn(plot: Plot): string[] {
    return this.candidates.filter((record) => record.plot === plot && this.owned.has(record.id)).map((record) => this.home(record).address);
  }

  /** Takes the homes on the given plots off the market as the ballpark grows into them; returns what any owned ones paid back. */
  clearPlots(plots: readonly Plot[]): number {
    const gone = this.candidates.filter((record) => record.plot !== null && plots.includes(record.plot));
    let refund = 0;
    for (const record of gone) {
      const owned = this.owned.get(record.id);
      if (!owned) continue;
      refund += owned.spent;
      this.owned.delete(record.id);
      this.close(this.home(record));
    }
    this.candidates = this.candidates.filter((record) => !gone.includes(record));
    if (refund > 0) this.rebuildShells();
    if (gone.length) this.revision++;
    this.economy.money += refund;
    return refund;
  }

  view(id: string): HomeView | null {
    const home = this.byId(id);
    if (!home) return null;
    const owned = this.owned.get(id);
    const tier = owned ? tierIndex(owned.tier) : 0;
    const next = HOME_TIERS[tier + 1];
    const { w, d } = home.plan.record.building;
    const parked = owned ? this.parked(home) : [];
    return {
      address: home.address,
      owned: !!owned,
      price: home.price,
      size: `${Math.round(w)} by ${Math.round(d)} m`,
      tier,
      tierName: HOME_TIER_SPECS[HOME_TIERS[tier] ?? 'starter'].name,
      tiers: HOME_TIERS.map((name, index) => ({
        name: HOME_TIER_SPECS[name].name,
        price: homeTierPrice(home.price, name),
        spots: Math.min(home.spots.length, HOME_TIER_SPECS[name].spots),
        blurb: HOME_TIER_SPECS[name].blurb,
        current: index === tier,
      })),
      upgradePrice: owned && next ? homeTierPrice(home.price, next) : null,
      spots: this.spots(home),
      capacity: home.spots.length,
      parked,
      refund: owned?.spent ?? 0,
      sellReason: parked.length ? 'Drive every car out of the garage before you sell' : '',
    };
  }

  private parked(home: HomePlan): string[] {
    return this.fleet.all.filter((vehicle) => this.inGarage(home, vehicle)).map((vehicle) => vehicle.spec.name);
  }

  private inGarage(home: HomePlan, vehicle: Vehicle): boolean {
    const { garage, plan } = home;
    const { s, v } = toLocal(plan.frame, vehicle.x, vehicle.z);
    return s > garage.s0 && s < garage.s1 && v > garage.v0 && v < plan.frame.depth;
  }

  /** Whether a vehicle stands inside the garage of a home the player owns. */
  garaged(vehicle: Vehicle): boolean {
    return [...this.byBuilding.values()].some((home) => this.owned.has(home.id) && this.inGarage(home, vehicle));
  }

  /** Swaps the city's box for an open shell, puts up the garage door and clears the pavement in front of it. */
  private open(home: HomePlan) {
    if (this.byBuilding.has(home.plan)) return;
    const opened = this.city.openBuilding(home.id);
    if (opened) this.grid.remove([opened]);
    const { door, frame } = home.plan;
    const driveway = areaOf(localBox(frame, -door.width / 2 - 0.6, door.width / 2 + 0.6, 0, 1, -DRIVEWAY, -0.05));
    this.grid.remove(this.city.clearDoorway(frame, door.width, DRIVEWAY));
    this.fleet.clearArea(driveway);
    const garageDoor = new GarageDoor(home, HOME_LOOKS[this.tier(home)]);
    this.doors.set(home.id, garageDoor);
    this.group.add(garageDoor.group);
    this.byBuilding.set(home.plan, home);
    this.buildings.push(home.plan);
  }

  /** Takes the shell, the garage door and the streaming away again and puts the city's box back. */
  private close(home: HomePlan) {
    if (!this.byBuilding.has(home.plan)) return;
    this.doors.get(home.id)?.group.removeFromParent();
    this.doors.delete(home.id);
    this.byBuilding.delete(home.plan);
    this.buildings.splice(this.buildings.indexOf(home.plan), 1);
    const box = this.city.closeBuilding(home.id);
    if (box) this.grid.add([box]);
  }

  /** All home shells bake together into a few draw calls, so they are rebuilt whenever another home opens. */
  private rebuildShells() {
    if (this.shells) {
      this.shells.traverse((child) => {
        if (child instanceof THREE.Mesh) child.geometry.dispose();
      });
      this.shells.removeFromParent();
    }
    this.grid.remove(this.shellColliders);
    const group = new THREE.Group();
    const colliders: THREE.Box3[] = [];
    for (const home of this.byBuilding.values()) {
      const shell = buildHomeShell(home, { facade: home.plan.record.building.facade, roof: this.city.roofMaterial, trim: this.city.darkMaterial });
      colliders.push(...shell.colliders);
      group.add(shell.group);
    }
    bake(group);
    this.grid.add(colliders);
    this.shellColliders = colliders;
    this.shells = group;
    this.group.add(group);
  }

  /** Owned homes for the city map. */
  points(): PointOfInterest[] {
    return [...this.byBuilding.values()].map((home) => {
      const at = toWorld(home.plan.frame, 0, home.plan.frame.depth / 2);
      return { id: `home:${home.id}`, kind: 'home', label: home.address, detail: `Your home, ${HOME_TIER_SPECS[this.tier(home)].name}`, x: at.x, z: at.z, owned: true };
    });
  }

  pins(): { x: number; z: number; color: string }[] {
    return [...this.byBuilding.values()].map((home) => ({ x: home.plan.frame.x, z: home.plan.frame.z, color: PIN }));
  }

  state(): HomesState {
    return { owned: [...this.owned.values()].map((home) => ({ ...home })) };
  }

  /** Runs after the saved vehicle poses, as clearing a driveway only takes away cars still parked where the city put them. */
  restore(saved: HomesState) {
    let refund = 0;
    for (const home of saved.owned) {
      const plan = this.byId(home.id);
      if (this.owned.has(home.id)) continue;
      if (!plan) {
        refund += home.spent;
        continue;
      }
      this.owned.set(home.id, { ...home });
      this.open(plan);
    }
    if (this.owned.size) this.rebuildShells();
    if (refund > 0) {
      this.economy.money += refund;
      this.announce(`The city took back a home of yours and paid you ${formatMoney(refund)}`);
    }
    this.revision++;
  }
}
