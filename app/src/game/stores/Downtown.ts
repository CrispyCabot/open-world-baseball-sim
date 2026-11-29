import {
  CAR_MODELS,
  CAR_STATS,
  OFFLINE_CAP_SECONDS,
  PIZZA_JOB,
  PLOT_NAMES,
  TIER_NAMES,
  plotTier,
  type Plot,
  SPECIAL_CARS,
  SPECIAL_CAR_PRICES,
  STORE_ECONOMY,
  STORE_ITEMS,
  STORE_KIND_NAMES,
  STORE_MANAGER,
  STORE_TIER_EARNINGS,
  STORE_TIER_NAMES,
  STORE_TIER_SPEED,
  formatMoney,
  managerFee,
  marketingPrice,
  ownedCarName,
  ownedRepairPrice,
  rebuildPrice,
  rebuyPrice,
  repairPrice,
  salePrice,
  storeTierPrice,
  unitCost,
  type CarLook,
  carLookPrice,
  carLookSchema,
  DEFAULT_CAR_LOOK,
  type OwnedStore,
  type SpecialCar,
  type StoresState,
  type HomesState,
  type LootItem,
} from '@owbs/shared';
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import type { SoundPosition } from '../audio/SoundPosition.js';
import { bake, collapse } from '../bake.js';
import { hashString } from '../buildings/hash.js';
import { Decor } from '../city/Decor.js';
import { storefront } from '../city/exterior.js';
import { createRandom, pick } from '../random.js';
import type { BakedRange } from '../BakedRange.js';
import type { BuildingRecord } from '../buildings/BuildingRecord.js';
import type { BuildingPlan } from '../buildings/BuildingPlan.js';
import { planCity } from '../buildings/cityPlan.js';
import { INTERIOR_FLOOR } from '../buildings/planning.js';
import { buildFloorStructure } from '../buildings/floorStructure.js';
import { inside, localBox, toLocal, toWorld } from '../buildings/frame.js';
import { InteriorBuilder } from '../buildings/InteriorBuilder.js';
import { BuildingRegistry } from '../buildings/registry.js';
import { buildShell } from '../buildings/shell.js';
import { letteredSign, SignAtlas } from '../buildings/SignAtlas.js';
import type { StoreFrontPlan } from '../buildings/StoreFrontPlan.js';
import type { City } from '../City.js';
import type { Doorway } from '../city/Doorway.js';
import type { ColliderGrid } from '../ColliderGrid.js';
import type { Economy } from '../Economy.js';
import { RestockTrucks } from '../streets/RestockTrucks.js';
import { RoadGraph } from '../streets/RoadGraph.js';
import type { Fleet } from '../vehicles/Fleet.js';
import { Homes } from '../homes/Homes.js';
import type { PointOfInterest } from '../worldmap/PointOfInterest.js';
import { PARK_BLOCK, PARKING_OFFSET, blockCenter, roadCenter } from '../layout.js';
import { vehicleSpec } from '../vehicles/kinds.js';
import type { ParkBuilder } from '../ballpark/management/ParkBuilder.js';
import type { Navigation } from '../navigation/Navigation.js';
import type { TrainingSpot } from '../training/TrainingSpot.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import { dealerSpec } from './carSpecs.js';
import { OwnedCars } from './OwnedCars.js';
import { dressStore } from './dressStore.js';
import type { Delivery } from './Delivery.js';
import type { DowntownStep } from './DowntownStep.js';
import { dressGarage } from './garage.js';
import { buildHallEquipment, dressHall, hallSpots } from './trainingHall.js';
import { disposeTree } from '../dispose.js';
import { ItemShelves } from './ItemShelves.js';
import { ManagerBot } from './ManagerBot.js';
import { managerRoute } from './managerRoute.js';
import { PizzaJob } from './PizzaJob.js';
import type { PlaceOfInterest } from './PlaceOfInterest.js';
import type { ShelfEntry } from './ShelfEntry.js';
import { dressShowroom, showroomCars, showroomDisplay, showroomPaint } from './showroom.js';
import { dogBadge, pizzaSign } from './signs.js';
import type { StoreAction } from './StoreAction.js';
import { StoreLedger } from './StoreLedger.js';
import type { StoreView } from './StoreView.js';
import { KIND_ACCENTS } from './themes.js';

const LOAD_REACH = 26;
/** City awnings hang about this high over a shop front, so the sign goes above them. */
const AWNING_CLEAR = 3.3;
const COUNTER_REACH = 1.6;
const SLOT_REACH = 1.05;
const CALL_REACH = 1.3;
const BAY_REACH = 3.6;
/** On the curb across from the spawn, east of the super car's spot. */
const STARTER_SPOT = { x: blockCenter(PARK_BLOCK.i) + 7, z: roadCenter(3) + PARKING_OFFSET, heading: Math.PI / 2 };
const DRIVE_IN_DOOR = 4;
const STORE_AWNINGS = ['#2f6f73', '#3f5f8f', '#5c7f45', '#8a3b4a', '#c27a2c'];
/** Out from a drive-in door across the pavement and the curb lane, kept free of parked cars. */
const DRIVEWAY = 9;
const ARRIVE_REACH = 12;
const DELIVERY = 'delivery';
const NO_SPOTS: readonly TrainingSpot[] = [];
const DOOR_REACH = 0.9;
const WALK_LIMIT = 8;
/** Real seconds between shelf rebuilds while sales empty them, so sped-up time cannot rebuild every frame. */
const SHELF_REFRESH = 0.25;
const DISPLAY_SPIN = 0.35;
/** The pizza oven's roar comes from behind the counter, towards the back of the shop. */
const OVEN_BEHIND = 1.5;
const ELEVATOR_DOORS = 0.4;
const ROLE_PINS = { store: '#4f8a6a', carStore: '#2f6db3', pizza: '#e0574b', mechanic: '#e1a93c', gym: '#c0563f', cages: '#c58a2b', police: '#3b6fe0', sketchy: '#8e5bc8', plain: '#9aa3ab' } as const;

type Screen = { kind: 'store'; id: string } | { kind: 'home'; id: string } | { kind: 'elevator' } | { kind: 'car'; id: string; slot: number } | { kind: 'repair'; id: string } | { kind: 'barber'; id: string } | { kind: 'special'; id: string; car: SpecialCar } | { kind: 'customize'; id: string; vehicle: Vehicle };

interface Loaded {
  plan: BuildingPlan;
  floor: number;
  builder: InteriorBuilder;
  shelves: ItemShelves;
  cars: { group: THREE.Group; colliders: THREE.Box3[] } | null;
  /** The dealership's turntable with the special car, while it is on show. */
  display: { group: THREE.Group; spin: THREE.Group; colliders: THREE.Box3[] } | null;
  /** The gym's or batting cages' machines and their stations. */
  hall: { builder: ParkBuilder; spots: readonly TrainingSpot[] } | null;
  atlas: SignAtlas;
  look: string;
  stock: string;
}

function capitalise(text: string): string {
  return text.replace(/^./, (first) => first.toUpperCase());
}

function step(): DowntownStep {
  return { prompt: '', used: false, exit: false, walkTo: null, enter: null, teleport: null };
}

/**
 * The enterable side of the city: shells in place of the chosen buildings, the floor the player is near built on
 * demand, every store front's stock and money, restock trucks, the car showroom, the mechanic and the pizza job.
 */
export class Downtown {
  readonly group = new THREE.Group();
  readonly registry: BuildingRegistry;
  readonly plans: BuildingPlan[];
  readonly ledger: StoreLedger;
  readonly trucks: RestockTrucks;
  readonly job: PizzaJob;
  readonly pizzaBox: THREE.Mesh;
  readonly homes: Homes;
  /** The store buildings and the owned homes, which stream their floors the same way. */
  private readonly enterable: readonly BuildingPlan[][];
  readonly owned: OwnedCars;
  private specialLooks: Partial<Record<SpecialCar, CarLook>> = {};
  private looksVersion = 0;
  /** Called when a screen should open: a store counter, a home, the elevator, a car or a repair. */
  onOpen: () => void = () => {};
  /** Whether a night in bed can move the clock on, and moving it to the morning. */
  canSleep: () => boolean = () => false;
  sleep: () => void = () => {};
  /** Something was taken off a shelf without paying, or a showroom car was driven off. */
  onShoplift: (item: LootItem) => void = () => {};
  onCarTheft: (vehicle: Vehicle, value: number) => void = () => {};
  /** The phone in an owned home's living room was picked up. */
  usePhone: () => void = () => {};
  private readonly graph = new RoadGraph();
  private readonly fronts = new Map<string, { store: StoreFrontPlan; plan: BuildingPlan }>();
  /** Each store building's part of the baked shells and its colliders, so a building on a plot can be torn down. */
  private readonly shellRanges = new Map<string, BakedRange[]>();
  private readonly shellColliders = new Map<string, THREE.Box3[]>();
  private readonly exterior: SignAtlas;
  private readonly badges: SignAtlas;
  private readonly manager = new ManagerBot();
  private loaded: Loaded | null = null;
  private screen: Screen | null = null;
  private pending = step();
  private shelfWait = 0;

  constructor(
    private readonly city: City,
    private readonly grid: ColliderGrid,
    private readonly economy: Economy,
    private readonly fleet: Fleet,
    private readonly announce: (text: string) => void,
    private readonly navigation: Navigation,
  ) {
    this.owned = new OwnedCars(fleet);
    this.registry = new BuildingRegistry(city.buildings, city.design);
    this.plans = planCity(this.registry);
    for (const plan of this.plans) {
      for (const store of [...plan.floors.flatMap((floor) => floor.stores), ...(plan.showroom ? [plan.showroom] : [])]) this.fronts.set(store.id, { store, plan });
    }
    this.ledger = new StoreLedger(economy, [...this.fronts.values()].map((front) => front.store));
    this.trucks = new RestockTrucks(this.graph);
    this.trucks.onDelivered = (id) => {
      this.ledger.delivered(id);
      const door = this.fronts.get(id)?.plan.record.building.door;
      if (door) audio.play('city.restock', { at: door });
      this.announce(`${this.fronts.get(id)?.store.name ?? 'Your store'} is restocked`);
    };
    const customers = this.registry.all.filter((record) => record.usable && record.plot === null && record.role === 'plain').map((record) => record.building);
    this.job = new PizzaJob(this.graph, customers);
    navigation.onArrive((destination) => {
      if (destination.source === DELIVERY && this.job.active) this.job.active.arrived = true;
    });
    this.exterior = new SignAtlas(this.plans.length);
    this.badges = new SignAtlas(2, 256, 256);
    this.buildShells();
    this.homes = new Homes(this.registry, city, grid, fleet, economy, announce);
    this.enterable = [this.plans, this.homes.buildings];
    this.group.add(this.trucks.group, this.homes.group, this.manager.root);
    this.pizzaBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.42), new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.7 }));
    this.pizzaBox.position.set(0, 1.05, 0.38);
    this.pizzaBox.visible = false;
  }

  private buildShells() {
    const shells = new THREE.Group();
    for (const plan of this.plans) {
      const building = plan.record.building;
      const opened = this.city.openBuilding(plan.record.id);
      if (opened) this.grid.remove([opened]);
      if (plan.door.width >= DRIVE_IN_DOOR) this.grid.remove(this.city.clearDoorway(plan.frame, plan.door.width));
      const shell = buildShell(plan, { facade: building.facade, roof: this.city.roofMaterial, trim: this.city.darkMaterial });
      const { width, base } = plan.frame;
      const height = Math.min(1.1, (width - 1.2) / 4);
      const role = plan.record.role;
      const colour = role === 'carStore' ? '#c8423a' : role === 'mechanic' ? '#e1a93c' : role === 'gym' ? '#c0563f' : role === 'cages' ? '#c58a2b' : '#1f2a3f';
      const sign = this.exterior.sign(height * 4, height, role === 'pizza' ? pizzaSign() : letteredSign(plan.name, colour, '#ffffff'));
      const signBottom = base + Math.max(plan.door.height + 0.25, AWNING_CLEAR);
      if (sign) shell.place(sign, 0, signBottom + height / 2, -0.03, Math.PI);
      const look = createRandom(hashString(`${this.city.design.buildingSalt}:${plan.record.id}:front`));
      const front = new Decor();
      storefront(front, look, {
        width,
        base,
        door: plan.door,
        color: role === 'store' ? pick(look, STORE_AWNINGS) : role === 'pizza' ? '#c8423a' : colour,
        sign: signBottom,
        awning: !this.city.hasAwning(plan.record.id),
        frame: false,
        planters: role === 'pizza' ? 2.7 : undefined,
      });
      shell.group.add(...front.meshes(this.city.decorMaterial, this.city.lampMaterial));
      if (role === 'pizza' && width / 2 - 0.3 > plan.door.width / 2 + 2.2) {
        const badge = this.badges.sign(1.8, 1.8, dogBadge());
        if (badge) shell.place(badge, plan.door.width / 2 + 1.3, base + 1.6, -0.03, Math.PI);
      }
      this.grid.add(shell.colliders);
      this.shellColliders.set(plan.record.id, shell.colliders);
      shell.group.traverse((child) => {
        if (child instanceof THREE.Mesh) child.userData.tag = `shell:${plan.record.id}`;
      });
      shells.add(shell.group);
    }
    for (const [tag, ranges] of bake(shells)) this.shellRanges.set(tag.slice('shell:'.length), ranges);
    this.group.add(shells);
  }

  /** What the player owns on a plot, by name, all of which has to be sold before the ballpark grows into it. */
  ownedOn(plot: Plot): string[] {
    const stores = [...this.fronts.values()].filter(({ store, plan }) => plan.record.plot === plot && this.ledger.owned.has(store.id)).map(({ store }) => store.name);
    return [...stores, ...this.homes.ownedOn(plot)];
  }

  /**
   * Tears down every store building and home on the given plots as the ballpark grows into them: shells, interiors,
   * stock, sale lines and map pins. Anything still owned there is paid back in full.
   */
  clearPlots(plots: readonly Plot[]) {
    const gone = this.plans.filter((plan) => plan.record.plot !== null && plots.includes(plan.record.plot));
    const stores = gone.flatMap((plan) => [...plan.floors.flatMap((floor) => floor.stores), ...(plan.showroom ? [plan.showroom] : [])]);
    for (const store of stores) this.fronts.delete(store.id);
    const refund = this.ledger.remove(stores.map((store) => store.id)) + this.homes.clearPlots(plots);
    for (const plan of gone) {
      collapse(this.shellRanges.get(plan.record.id) ?? []);
      this.grid.remove(this.shellColliders.get(plan.record.id) ?? []);
      this.shellRanges.delete(plan.record.id);
      this.shellColliders.delete(plan.record.id);
      this.plans.splice(this.plans.indexOf(plan), 1);
    }
    this.dropGone();
    if (refund > 0) this.announce(`The ballpark bought out what you still owned on its new ground for ${formatMoney(refund)}`);
  }

  /** Throws away the loaded floor and any open screen of a building that no longer stands. */
  private dropGone() {
    const standing = (plan: BuildingPlan) => this.plans.includes(plan) || this.homes.buildings.includes(plan);
    if (this.loaded && !standing(this.loaded.plan)) this.unload();
    const screen = this.screen;
    if (screen && screen.kind !== 'elevator' && screen.kind !== 'home' && !this.fronts.has(screen.id)) this.screen = null;
  }

  private plotNote(record: BuildingRecord, owned: boolean): string {
    const plot = record.plot;
    if (!plot) return '';
    const where = `This building stands on the ${PLOT_NAMES[plot].toLowerCase()}, which the ballpark grows into at ${TIER_NAMES[plotTier(plot)]}`;
    return owned ? `${where}. Sell it before the park expands there, as the building is torn down then` : `${where}. The building is torn down then`;
  }

  /** Every store front for a map: kind, name, door and ownership. */
  places(): PlaceOfInterest[] {
    return [...this.fronts.values()].map(({ store, plan }) => {
      const at = toWorld(plan.frame, (store.rect.s0 + store.rect.s1) / 2, (store.rect.v0 + store.rect.v1) / 2);
      return { id: store.id, kind: store.kind, name: store.name, building: plan.name, floor: store.floor, x: at.x, z: at.z, owned: this.ledger.owned.has(store.id) };
    });
  }

  /** A dot on the minimap at each enterable building's door and each home the player owns. */
  pins(): { x: number; z: number; color: string }[] {
    return [...this.plans.map((plan) => ({ x: plan.frame.x, z: plan.frame.z, color: ROLE_PINS[plan.record.role] })), ...this.homes.pins()];
  }

  /** The homes the player owns, for the city map. */
  homePoints(): PointOfInterest[] {
    return this.homes.points();
  }

  get delivery(): { payout: number; secondsLeft: number } | null {
    return this.job.active ? { payout: this.job.payout, secondsLeft: Math.ceil(this.job.secondsLeft) } : null;
  }

  private get pizzaFront(): { store: StoreFrontPlan; plan: BuildingPlan } | undefined {
    return [...this.fronts.values()].find((front) => front.store.kind === 'pizza');
  }

  private floorOf(plan: BuildingPlan, y: number): number {
    return THREE.MathUtils.clamp(Math.round((y - plan.frame.base) / INTERIOR_FLOOR), 0, Math.max(0, plan.floors.length - 1));
  }

  /** The stations of the gym or batting cages floor that is loaded, if any, for Training. */
  get trainingSpots(): readonly TrainingSpot[] {
    return this.loaded?.hall?.spots ?? NO_SPOTS;
  }

  /** True while a store's screen is open. */
  get shopping(): boolean {
    return this.screen !== null;
  }

  /** While the barber's screen is open, the world heading that faces the shop's mirrors; null otherwise. */
  barberHeading(): number | null {
    const screen = this.screen;
    if (screen?.kind !== 'barber') return null;
    const front = this.fronts.get(screen.id);
    return front ? front.plan.frame.heading - (front.store.facing * Math.PI) / 2 : null;
  }

  indoors(position: THREE.Vector3): boolean {
    return this.locate(position) !== null;
  }

  /** The kind of building a position is inside, for its door's sound and the room tone; null outdoors. */
  doorway(position: THREE.Vector3): Doorway | null {
    const plan = this.locate(position);
    if (!plan) return null;
    return this.homes.homeOf(plan) ? 'home' : plan.record.role;
  }

  /** Where the Misters Pizza oven roars, behind its counter. */
  get ovenSpot(): SoundPosition | null {
    const front = this.pizzaFront;
    if (!front) return null;
    const { counter, rect } = front.store;
    const at = toWorld(front.plan.frame, counter.s, Math.min(counter.v + OVEN_BEHIND, rect.v1 - 0.5));
    return { x: at.x, z: at.z };
  }

  /** The id of the owned home the player is inside, or null. */
  homeAt(position: THREE.Vector3): string | null {
    const plan = this.homes.buildings.find((candidate) => inside(candidate.frame, position.x, position.z));
    return plan ? (this.homes.homeOf(plan)?.id ?? null) : null;
  }

  private locate(position: THREE.Vector3): BuildingPlan | null {
    const within = (plan: BuildingPlan) => inside(plan.frame, position.x, position.z);
    return this.plans.find(within) ?? this.homes.buildings.find(within) ?? null;
  }

  /** Owned stores sell on store time: real seconds times the clock's scale, from the game clock. */
  trade(seconds: number, day: number) {
    this.ledger.tick(seconds, day);
  }

  /** traffic holds the points of the cars in traffic, which the restock trucks wait for as long as it takes. */
  update(dt: number, position: THREE.Vector3, obstacles: readonly THREE.Vector2[], traffic: readonly THREE.Vector2[]) {
    for (const owned of this.ledger.owned.values()) {
      if (!owned.restocking || this.trucks.busy(owned.id)) continue;
      const front = this.fronts.get(owned.id);
      if (!front || !this.trucks.send(owned.id, front.plan.record.building)) this.ledger.delivered(owned.id);
    }
    this.trucks.update(dt, obstacles, traffic);
    this.trucks.sweep(position.x, position.z);
    this.homes.update(dt, position);
    if (this.job.active) this.job.active.elapsed += dt;
    this.pizzaBox.visible = !!this.job.active;
    if (this.loaded?.display) this.loaded.display.spin.rotation.y += dt * DISPLAY_SPIN;
    this.shelfWait = Math.max(0, this.shelfWait - dt);
    this.stream(position);
    this.staff(dt, position);
  }

  /** Walks the loaded store's manager round its floor while one is hired, and hides it everywhere else. */
  private staff(dt: number, position: THREE.Vector3) {
    const loaded = this.loaded;
    const store = loaded && !this.homes.homeOf(loaded.plan) ? this.storesOn(loaded.plan, loaded.floor)[0] : undefined;
    if (!loaded || !store || !this.ledger.owned.get(store.id)?.manager.hired) {
      this.manager.hide();
      return;
    }
    if (this.manager.storeId !== store.id) {
      const y = (loaded.plan.showroom ? loaded.plan.frame.base : (loaded.plan.floors[loaded.floor]?.y ?? loaded.plan.frame.base)) + 0.02;
      this.manager.show(store.id, loaded.plan.frame, y, managerRoute(loaded.plan, loaded.floor, store), KIND_ACCENTS[store.kind]);
    }
    this.manager.update(dt, position);
  }

  /** Builds the floor the player is on or walking up to, and throws away the one they left. */
  private stream(position: THREE.Vector3) {
    let plan = this.locate(position);
    let floor = plan ? this.floorOf(plan, position.y) : 0;
    if (!plan) {
      let best = LOAD_REACH;
      for (const list of this.enterable) {
        for (const candidate of list) {
          const distance = Math.hypot(candidate.frame.x - position.x, candidate.frame.z - position.z);
          if (distance < best) {
            best = distance;
            plan = candidate;
          }
        }
      }
      floor = 0;
    }
    const loaded = this.loaded;
    if (!plan) {
      if (loaded && Math.hypot(loaded.plan.frame.x - position.x, loaded.plan.frame.z - position.z) > LOAD_REACH + 10) this.unload();
      return;
    }
    if (!loaded || loaded.plan !== plan || loaded.floor !== floor || loaded.look !== this.look(plan, floor)) this.load(plan, floor);
    else if (this.shelfWait <= 0 && loaded.stock !== this.stock(plan, floor)) {
      this.restockShelves(loaded);
      this.shelfWait = SHELF_REFRESH;
    }
  }

  private storesOn(plan: BuildingPlan, floor: number): StoreFrontPlan[] {
    return plan.showroom ? [plan.showroom] : (plan.floors[floor]?.stores ?? []);
  }

  private look(plan: BuildingPlan, floor: number): string {
    const home = this.homes.homeOf(plan);
    if (home) return this.homes.look(home);
    return this.storesOn(plan, floor)
      .map((store) => this.ledger.owned.get(store.id)?.tier ?? 0)
      .join(',');
  }

  private stock(plan: BuildingPlan, floor: number): string {
    const versions = this.storesOn(plan, floor)
      .map((store) => this.ledger.version(store.id))
      .join(',');
    return plan.display ? `${versions}|${this.onDisplay() ?? ''}|${this.looksVersion}` : versions;
  }

  /** The special car on the dealership's turntable: always in Sandbox, in Standard until it is bought. */
  private onDisplay(): SpecialCar | null {
    const car = SPECIAL_CARS[0];
    return car && (this.economy.rules.specialCarsUnlocked || !this.economy.hasCar(car)) ? car : null;
  }

  /**
   * Moves the cars the city parked in front of the dealership's and the mechanic's doors off the street. Runs after a
   * save's vehicle poses, so a car the player left there stays.
   */
  clearDriveways() {
    for (const plan of this.plans) {
      const { door, frame } = plan;
      if (door.width < DRIVE_IN_DOOR) continue;
      const box = localBox(frame, -door.width / 2 - 0.6, door.width / 2 + 0.6, 0, 1, -DRIVEWAY, -0.05);
      this.fleet.clearArea({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z });
    }
  }

  /** Standard keeps an unbought special car off the street; it is only sold at the dealership. Saves that own one keep it. */
  placeSpecialCars() {
    for (const car of SPECIAL_CARS) {
      const vehicle = this.special(car);
      if (vehicle && !this.economy.hasCar(car)) this.fleet.retire(vehicle);
    }
  }

  private tier(id: string): number {
    return this.ledger.owned.get(id)?.tier ?? 0;
  }

  private load(plan: BuildingPlan, floor: number) {
    this.unload();
    const stores = this.storesOn(plan, floor);
    const atlas = new SignAtlas(stores.length + 2);
    const builder = new InteriorBuilder(plan.frame);
    const home = this.homes.homeOf(plan);
    if (home) this.homes.dress(builder, home, floor, atlas);
    else if (plan.showroom) dressShowroom(builder, plan, this.tier(plan.showroom.id));
    else {
      const layout = plan.floors[floor];
      if (layout) {
        buildFloorStructure(builder, plan, layout, atlas);
        for (const store of layout.stores) {
          if (layout.hall === 'mechanic') dressGarage(builder, layout, store, this.tier(store.id));
          else if (layout.hall) dressHall(builder, plan, layout);
          else dressStore(builder, layout, store, this.tier(store.id), atlas);
        }
      }
    }
    builder.bake();
    this.grid.add(builder.colliders);
    const shelves = new ItemShelves(plan.frame);
    this.group.add(builder.group, shelves.group);
    const layout = plan.floors[floor];
    const spots = layout ? hallSpots(plan, layout) : [];
    const hall = layout && spots.length ? { builder: buildHallEquipment(plan, layout, spots), spots } : null;
    if (hall) {
      this.grid.add(hall.builder.colliders);
      this.group.add(hall.builder.group);
    }
    this.loaded = { plan, floor, builder, shelves, cars: null, display: null, hall, atlas, look: this.look(plan, floor), stock: '' };
    this.restockShelves(this.loaded);
  }

  private restockShelves(loaded: Loaded) {
    const { plan, floor } = loaded;
    loaded.stock = this.stock(plan, floor);
    if (plan.showroom) {
      const id = plan.showroom.id;
      if (loaded.cars) this.dropCars(loaded.cars);
      if (loaded.display) this.dropCars(loaded.display);
      const models = plan.showroom.slots.map((_, slot) => this.ledger.itemAt(id, slot));
      loaded.cars = showroomCars(plan, models, (slot) => this.ledger.generation(id, slot));
      this.grid.add(loaded.cars.colliders);
      this.group.add(loaded.cars.group);
      const car = this.onDisplay();
      loaded.display = car ? showroomDisplay(plan, vehicleSpec(car), this.tier(id), this.economy.hasCar(car) ? (this.specialLooks[car] ?? DEFAULT_CAR_LOOK) : DEFAULT_CAR_LOOK) : null;
      if (loaded.display) {
        this.grid.add(loaded.display.colliders);
        this.group.add(loaded.display.group);
      }
      return;
    }
    const y = plan.floors[floor]?.y ?? plan.frame.base;
    const entries: ShelfEntry[] = [];
    for (const store of this.storesOn(plan, floor)) {
      store.slots.forEach((slot, index) => {
        const item = this.ledger.itemAt(store.id, index);
        if (item !== null) entries.push({ kind: store.kind, index: item, slot, y, units: this.ledger.units(store.id, index) });
      });
    }
    loaded.shelves.set(entries);
  }

  private unload() {
    const loaded = this.loaded;
    if (!loaded) return;
    this.grid.remove(loaded.builder.colliders);
    loaded.shelves.clear();
    loaded.shelves.group.removeFromParent();
    loaded.builder.group.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    loaded.builder.group.removeFromParent();
    if (loaded.cars) this.dropCars(loaded.cars);
    if (loaded.display) this.dropCars(loaded.display);
    if (loaded.hall) {
      this.grid.remove(loaded.hall.builder.colliders);
      disposeTree(loaded.hall.builder.group);
      loaded.hall.builder.group.removeFromParent();
    }
    loaded.atlas.dispose();
    this.loaded = null;
  }

  /** Vehicle materials are shared by every vehicle, so only the merged geometry goes. */
  private dropCars(cars: { group: THREE.Group; colliders: THREE.Box3[] }) {
    this.grid.remove(cars.colliders);
    cars.group.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    cars.group.removeFromParent();
  }

  private open(screen: Screen) {
    this.screen = screen;
    this.onOpen();
  }

  close() {
    const screen = this.screen;
    if (screen?.kind === 'customize') {
      const saved = this.savedLook(screen.vehicle);
      if (saved && JSON.stringify(saved) !== JSON.stringify(screen.vehicle.look)) screen.vehicle.restyle(saved);
    }
    this.screen = null;
  }

  /** The look the player paid for on a car they own, or null for a car that is not theirs to do up. */
  private savedLook(vehicle: Vehicle): CarLook | null {
    const look = this.owned.look(vehicle);
    if (look) return look;
    const car = SPECIAL_CARS.find((special) => special === vehicle.spec.kind);
    return car && this.economy.hasCar(car) ? (this.specialLooks[car] ?? DEFAULT_CAR_LOOK) : null;
  }

  /** The car on the mechanic's lift while its editor is open, for the camera to circle. */
  customizing(): Vehicle | null {
    return this.screen?.kind === 'customize' ? this.screen.vehicle : null;
  }

  /** Shows a look on the car being done up without paying for it; closing the editor puts the saved look back. */
  previewCar(look: CarLook) {
    const vehicle = this.customizing();
    if (vehicle) vehicle.restyle(carLookSchema.parse(look));
  }

  /** Pays the mechanic for everything that differs from the car's saved look and keeps it. */
  buyCarLook(look: CarLook): { note: string; close: boolean } {
    const screen = this.screen;
    if (screen?.kind !== 'customize') return { note: 'Bring your car into a mechanic first', close: false };
    const { vehicle } = screen;
    const saved = this.savedLook(vehicle);
    if (!saved) return { note: 'Only your own cars can be done up', close: false };
    const next = carLookSchema.parse(look);
    const price = carLookPrice(saved, next, this.ledger.owned.has(screen.id));
    if (price <= 0) return { note: 'Nothing has changed yet', close: false };
    if (!this.economy.spend(price)) return { note: `You need ${formatMoney(price)} for this work`, close: false };
    this.owned.setLook(vehicle, next);
    const car = SPECIAL_CARS.find((special) => special === vehicle.spec.kind);
    if (!this.owned.owns(vehicle) && car) this.specialLooks[car] = next;
    this.looksVersion++;
    vehicle.restyle(next);
    this.announce(`The ${vehicle.spec.name} is done up for ${formatMoney(price)}`);
    return { note: '', close: true };
  }

  /** Why the car in the bay cannot be done up, or '' when it can. */
  private customizeReason(vehicle: Vehicle): string {
    if (!this.savedLook(vehicle)) return 'Only your own cars can be done up: buy one at the car dealership';
    if (vehicle.wrecked) return 'Rebuild it first';
    if (vehicle.burning) return 'Put the fire out first: wait for it to burn out';
    return '';
  }

  /** The vehicle in the mechanic's bay: the one being driven if it is there, otherwise any parked in it. */
  private inBay(driving: Vehicle | null): Vehicle | null {
    const loaded = this.loaded;
    const bay = loaded?.plan.floors[loaded.floor]?.garage;
    if (!loaded || !bay) return null;
    const spot = toWorld(loaded.plan.frame, bay.s, bay.v);
    const near = (vehicle: Vehicle) => Math.hypot(vehicle.x - spot.x, vehicle.z - spot.z) < BAY_REACH;
    if (driving) return near(driving) ? driving : null;
    return this.fleet.all.find(near) ?? null;
  }

  /** While driving: the mechanic's bay and pulling up at a pizza customer. */
  drive(vehicle: Vehicle, interact: boolean): DowntownStep {
    const result = step();
    const delivery = this.job.active;
    if (delivery && delivery.walking === null && (delivery.arrived || Math.hypot(vehicle.x - delivery.door.x, vehicle.z - delivery.door.z) < ARRIVE_REACH)) {
      if (Math.abs(vehicle.speed) < 7) {
        delivery.walking = 0;
        result.exit = true;
        return result;
      }
      result.prompt = 'Slow down and stop for the delivery';
      return result;
    }
    if (this.inBay(vehicle) === vehicle && Math.abs(vehicle.speed) < 2 && this.loaded) {
      const id = this.loaded.plan.floors[this.loaded.floor]?.stores[0]?.id;
      if (!id) return result;
      const fix = vehicle.damage >= 0.5;
      if (!fix && this.customizeReason(vehicle)) return result;
      result.prompt = fix ? `E  Fix the ${vehicle.spec.name} for ${formatMoney(this.repairCost(id, vehicle))}` : `E  Customize the ${vehicle.spec.name}`;
      if (interact) {
        result.used = true;
        this.open(fix ? { kind: 'repair', id } : { kind: 'customize', id, vehicle });
      }
    }
    return result;
  }

  /** Wrecks are beyond saving, except the player's own cars, which the mechanic rebuilds. */
  private writtenOff(vehicle: Vehicle): boolean {
    return vehicle.wrecked && !this.specialKind(vehicle) && !this.owned.owns(vehicle);
  }

  private specialKind(vehicle: Vehicle): SpecialCar | null {
    const car = SPECIAL_CARS.find((special) => special === vehicle.spec.kind);
    return car && this.economy.hasCar(car) ? car : null;
  }

  /** A car of the player's own never costs more to fix than the mechanic charges to rebuild the same car. */
  private repairCost(id: string, vehicle: Vehicle): number {
    const owner = this.ledger.owned.has(id);
    const model = this.owned.modelOf(vehicle);
    return model ? ownedRepairPrice(model, vehicle.damage, owner) : repairPrice(vehicle.damage, owner);
  }

  /** On foot: store counters, wall items, showroom cars, the elevator and the walk up to a pizza customer's door; steal takes what is on offer instead. */
  walk(dt: number, position: THREE.Vector3, interact: boolean, steal = false): DowntownStep {
    const result = this.pending;
    this.pending = step();
    const delivery = this.job.active;
    if (delivery) {
      const distance = Math.hypot(position.x - delivery.door.x, position.z - delivery.door.z);
      if (delivery.walking === null && (delivery.arrived || distance < ARRIVE_REACH)) delivery.walking = 0;
      if (delivery.walking !== null) {
        delivery.walking += dt;
        if (distance < DOOR_REACH || delivery.walking > WALK_LIMIT) this.complete();
        else {
          result.walkTo = delivery.door;
          result.prompt = 'Delivering the pizza';
          return result;
        }
      }
    }
    if (result.enter || result.teleport) return result;
    const take = (prompt: string, action: () => void, theft?: () => void) => {
      result.prompt = theft ? `${prompt}   {steal}  Steal it` : prompt;
      if (interact) {
        result.used = true;
        action();
      } else if (steal && theft) {
        result.used = true;
        theft();
      }
      return result;
    };
    const offer = this.homes.offer(position);
    if (offer) {
      const { home } = offer;
      const what = offer.owned ? `Your home, ${home.address}: upgrades and garage` : `Buy this home for ${formatMoney(home.price)}`;
      return take(`E  ${what}`, () => this.open({ kind: 'home', id: home.id }));
    }
    const loaded = this.loaded;
    if (!loaded || this.locate(position) !== loaded.plan || this.floorOf(loaded.plan, position.y) !== loaded.floor) return result;
    const { plan } = loaded;
    const { s, v } = toLocal(plan.frame, position.x, position.z);
    const layout = plan.floors[loaded.floor];
    if (layout && plan.floors.length > 1 && Math.hypot(s - layout.call.s, v - layout.call.v) < CALL_REACH) return take('E  Take the elevator', () => this.open({ kind: 'elevator' }));
    const home = this.homes.homeOf(plan);
    if (home) {
      if (this.homes.atPhone(home, loaded.floor, s, v)) return take('E  Use the phone', () => this.usePhone());
      if (!this.homes.atBed(home, loaded.floor, s, v)) return result;
      if (!this.canSleep()) return take('Your bed. Turn on automatic day and night in the Sandbox tab to sleep', () => {});
      return take('E  Sleep until morning', () => {
        this.sleep();
        this.announce('Good morning');
      });
    }
    for (const store of this.storesOn(plan, loaded.floor)) {
      if (Math.hypot(s - store.counter.s, v - store.counter.v) < COUNTER_REACH) {
        if (store.kind === 'gym' || store.kind === 'cages') continue;
        if (store.kind === 'barber') return take(`E  ${store.name}: Get a new look`, () => this.open({ kind: 'barber', id: store.id }));
        const owned = this.ledger.owned.has(store.id);
        const what = store.kind === 'pizza' && !owned ? 'Order, take a delivery job or buy the store' : owned ? 'Run your store' : 'Shop or buy the store';
        return take(`E  ${store.name}: ${what}`, () => this.open({ kind: 'store', id: store.id }));
      }
    }
    if (plan.showroom) {
      const id = plan.showroom.id;
      const car = this.onDisplay();
      const display = plan.display;
      if (car && display && Math.hypot(s - display.s, v - display.v) < display.radius + 1.1) {
        const price = this.economy.hasCar(car) ? 'free in this game mode' : formatMoney(SPECIAL_CAR_PRICES[car]);
        return take(`E  Look at the ${vehicleSpec(car).name}, ${price}`, () => this.open({ kind: 'special', id, car }));
      }
      for (const [slot, bay] of plan.showroom.slots.entries()) {
        const model = CAR_MODELS[this.ledger.itemAt(id, slot) ?? -1];
        if (!model) continue;
        const spec = dealerSpec(model);
        if (Math.abs(s - bay.s) < spec.width / 2 + 0.9 && Math.abs(v - bay.v) < spec.length / 2 + 0.9) {
          const theft = this.ledger.owned.has(id) ? undefined : () => this.stealCar(id, slot);
          return take(`E  Look at the ${CAR_STATS[model].name}, ${formatMoney(this.ledger.priceOf(id, { id: model, name: model, price: CAR_STATS[model].price }))}`, () => this.open({ kind: 'car', id, slot }), theft);
        }
      }
      return result;
    }
    let chosen: { store: StoreFrontPlan; slot: number } | null = null;
    let bestDistance = SLOT_REACH;
    for (const store of this.storesOn(plan, loaded.floor)) {
      const { rect } = store;
      if (s < rect.s0 || s > rect.s1 || v < rect.v0 || v > rect.v1) continue;
      for (const [index, slot] of store.slots.entries()) {
        const distance = Math.hypot(s - slot.s, v - slot.v);
        if (distance < bestDistance && this.ledger.itemAt(store.id, index) !== null) {
          bestDistance = distance;
          chosen = { store, slot: index };
        }
      }
    }
    if (chosen) {
      const { store, slot } = chosen;
      const item = this.ledger.item(store.id, slot);
      const theft = this.ledger.owned.has(store.id) ? undefined : () => this.shoplift(store.id, slot);
      if (item) return take(`E  Buy the ${item.name.toLowerCase()} for ${formatMoney(this.ledger.priceOf(store.id, item))}`, () => this.buyOffShelf(plan, store, slot), theft);
    }
    return result;
  }

  /** Buying straight off the shelf rings it up on the counter's till. */
  private buyOffShelf(plan: BuildingPlan, store: StoreFrontPlan, slot: number) {
    const before = this.economy.money;
    this.announce(this.ledger.buyItem(store.id, slot).note);
    if (this.economy.money < before) audio.play('city.register', { at: toWorld(plan.frame, store.counter.s, store.counter.v) });
  }

  private shoplift(id: string, slot: number) {
    const taken = this.ledger.stealItem(id, slot);
    if (!taken) return;
    const front = this.fronts.get(id);
    const shelf = front?.store.slots[slot];
    if (front && shelf) audio.play('city.grab', { at: toWorld(front.plan.frame, shelf.s, shelf.v) });
    this.onShoplift({ id: taken.item.id, name: taken.item.name, value: taken.price });
  }

  /** Drives a showroom car off without paying: it waits at the exit bay like a bought one, but is nobody's to keep. */
  private stealCar(id: string, slot: number) {
    const front = this.fronts.get(id);
    const model = CAR_MODELS[this.ledger.itemAt(id, slot) ?? -1];
    const bay = front?.plan.bay;
    if (!front || !model || !bay) return;
    const paint = showroomPaint(id, slot, this.ledger.generation(id, slot));
    const taken = this.ledger.stealItem(id, slot);
    if (!taken) return;
    const spot = toWorld(front.plan.frame, bay.s, bay.v);
    const vehicle = new Vehicle(dealerSpec(model), paint);
    vehicle.setPose(spot.x, spot.z, front.plan.frame.heading + bay.heading);
    vehicle.build(true);
    this.onCarTheft(vehicle, taken.price);
    this.pending.enter = vehicle;
  }

  /** Drops the delivery and its route, leaving any waypoint the player set since alone. */
  private endDelivery() {
    this.job.cancel();
    if (this.navigation.destination?.source === DELIVERY) this.navigation.clear();
  }

  private complete() {
    const owned = this.pizzaFront ? this.ledger.owned.has(this.pizzaFront.store.id) : false;
    const pay = this.job.payout + (owned ? PIZZA_JOB.ownerBonus : 0);
    const door = this.job.active?.door;
    if (door) audio.play('city.pizza.doorbell', { at: door });
    this.economy.money += pay;
    this.job.deliveries++;
    this.endDelivery();
    this.announce(`Pizza delivered: ${formatMoney(pay)}${owned ? `, with ${formatMoney(PIZZA_JOB.ownerBonus)} as the owner` : ''}`);
  }

  view(driving: Vehicle | null): StoreView | null {
    const screen = this.screen;
    if (!screen) return null;
    const base: StoreView = { title: '', subtitle: '', plotNote: '', money: this.economy.money, store: null, home: null, items: [], floors: [], car: null, repair: null, job: null, barber: false, rebuild: [], garage: null, crime: null };
    if (screen.kind === 'elevator') {
      const loaded = this.loaded;
      if (!loaded) return null;
      return {
        ...base,
        title: loaded.plan.name,
        subtitle: 'Elevator. Pick a floor',
        floors: loaded.plan.floors.map((floor) => {
          if (this.homes.homeOf(loaded.plan)) return { floor: floor.floor, label: this.homes.floorLabel(floor.floor), current: floor.floor === loaded.floor };
          const names = floor.stores.map((store) => store.name).join(', ');
          return { floor: floor.floor, label: `${floor.floor === 0 ? 'Ground floor' : `Floor ${floor.floor + 1}`}${names ? `: ${names}` : ''}`, current: floor.floor === loaded.floor };
        }),
      };
    }
    if (screen.kind === 'home') {
      const home = this.homes.view(screen.id);
      const record = this.registry.byId(screen.id);
      if (!home) return null;
      return { ...base, title: home.address, subtitle: home.owned ? `Your home. ${home.tierName}` : 'Home for sale', plotNote: record ? this.plotNote(record, home.owned) : '', home };
    }
    const front = this.fronts.get(screen.id);
    if (!front) return null;
    const { store } = front;
    if (screen.kind === 'customize') {
      const saved = this.savedLook(screen.vehicle) ?? DEFAULT_CAR_LOOK;
      return {
        ...base,
        title: store.name,
        subtitle: `Customize the ${screen.vehicle.spec.name}. Pay for what you change`,
        garage: { name: screen.vehicle.spec.name, saved, owner: this.ledger.owned.has(store.id), editing: true, reason: this.customizeReason(screen.vehicle), sport: !!screen.vehicle.spec.sportWheels },
      };
    }
    if (screen.kind === 'barber') return { ...base, title: store.name, subtitle: 'Barbershop. Pick a new look and pay for what you change', barber: true };
    if (screen.kind === 'special') {
      const spec = vehicleSpec(screen.car);
      const free = this.economy.hasCar(screen.car);
      return {
        ...base,
        title: capitalise(spec.name),
        subtitle: `The main display at ${store.name}`,
        car: {
          name: capitalise(spec.name),
          blurb: 'The fastest thing in the city, with a boost that pins you to the seat',
          price: free ? 0 : SPECIAL_CAR_PRICES[screen.car],
          topSpeed: spec.maxSpeed,
          acceleration: spec.acceleration,
          steering: spec.maxSteer,
          mass: spec.mass,
          toughness: spec.toughness ?? 1,
          boost: !!spec.tuning?.boost,
          paint: spec.colors[0] ?? '#9fe01f',
          special: true,
        },
      };
    }
    if (screen.kind === 'car') {
      const model = CAR_MODELS[this.ledger.itemAt(store.id, screen.slot) ?? -1];
      if (!model) return null;
      const stats = CAR_STATS[model];
      return {
        ...base,
        title: stats.name,
        subtitle: `On sale at ${store.name}`,
        car: { ...stats, price: this.ledger.priceOf(store.id, { id: model, name: stats.name, price: stats.price }), paint: showroomPaint(store.id, screen.slot, this.ledger.generation(store.id, screen.slot)), special: false },
      };
    }
    const target = screen.kind === 'repair' || store.kind === 'mechanic' ? this.inBay(screen.kind === 'repair' ? driving : null) : null;
    const repair = target
      ? {
          name: target.spec.name,
          health: Math.max(0, Math.round(100 - target.damage)),
          price: this.repairCost(store.id, target),
          reason: this.writtenOff(target) ? 'This one is a write-off' : target.burning ? 'Put the fire out first: wait for it to burn out' : target.damage < 0.5 ? 'Nothing to fix' : '',
        }
      : null;
    const garage = target ? { name: target.spec.name, saved: this.savedLook(target) ?? DEFAULT_CAR_LOOK, owner: this.ledger.owned.has(store.id), editing: false, reason: this.customizeReason(target), sport: !!target.spec.sportWheels } : null;
    if (screen.kind === 'repair') return { ...base, title: store.name, subtitle: 'Mechanic', repair, garage };
    const owned = this.ledger.owned.get(store.id);
    const economy = STORE_ECONOMY[store.kind];
    const tier = owned?.tier ?? 0;
    const prices = STORE_ITEMS[store.kind].map((item) => salePrice(item.price, tier));
    const rows = new Map<number, StoreView['items'][number]>();
    store.slots.forEach((_, slot) => {
      const index = this.ledger.itemAt(store.id, slot);
      const item = index === null ? null : STORE_ITEMS[store.kind][index];
      if (index === null || !item) return;
      const row = rows.get(index);
      const units = this.ledger.units(store.id, slot);
      if (row) row.count += units;
      else rows.set(index, { slot, name: item.name, price: this.ledger.priceOf(store.id, item), count: units, carried: this.ledger.bag[item.id] ?? 0 });
    });
    const pizza = store.kind === 'pizza';
    return {
      ...base,
      title: store.name,
      subtitle: `${STORE_KIND_NAMES[store.kind]}${owned ? `, yours. ${STORE_TIER_NAMES[store.kind][tier]}` : ''}`,
      plotNote: this.plotNote(front.plan.record, !!owned),
      store: {
        name: store.name,
        kindName: STORE_KIND_NAMES[store.kind],
        owned: !!owned,
        price: economy.price,
        tier,
        tierName: STORE_TIER_NAMES[store.kind][tier] ?? '',
        tiers: STORE_TIER_NAMES[store.kind].map((name, index) => ({
          name,
          price: storeTierPrice(store.kind, index),
          earnings: STORE_TIER_EARNINGS[index] ?? 1,
          speed: STORE_TIER_SPEED[index] ?? 1,
          current: index === tier,
        })),
        upgradePrice: this.ledger.upgradePrice(store.id),
        refund: owned?.spent ?? 0,
        stocked: this.ledger.stocked(store.id),
        capacity: this.ledger.capacity(store.id),
        restockPrice: owned ? this.ledger.restockPrice(store.id) : 0,
        restocking: !!owned?.restocking,
        marketingPrice: marketingPrice(store.kind),
        marketingLeft: Math.ceil(owned?.marketingLeft ?? 0),
        saleSeconds: Math.round(economy.saleSeconds),
        itemRange: [Math.min(...prices), Math.max(...prices)],
        hourly: this.ledger.hourly(store.id, tier),
        unitCost: unitCost(store.kind),
        books: owned ? this.books(owned) : null,
        manager: owned
          ? { hired: owned.manager.hired, name: owned.manager.name, fee: managerFee(store.kind), cut: STORE_MANAGER.cut, restockBelow: STORE_MANAGER.restockBelow, short: this.ledger.managerShort(store.id) }
          : null,
      },
      items: store.kind === 'car' ? [] : [...rows.values()],
      rebuild: store.kind === 'mechanic' ? this.wrecks(store.id) : [],
      repair,
      job: pizza
        ? { hired: this.job.hired, deliveries: this.job.deliveries, active: !!this.job.active, payout: this.job.payout, ownerBonus: PIZZA_JOB.ownerBonus, owned: !!owned }
        : null,
    };
  }

  private books(owned: OwnedStore): NonNullable<StoreView['store']>['books'] {
    const today = this.ledger.today(owned);
    const managerPaid = owned.manager.paid;
    return { cash: owned.cash, float: this.ledger.managerFloat(owned.id), revenue: owned.revenue, restockSpent: owned.restockSpent, managerPaid, profit: owned.revenue - owned.restockSpent - managerPaid, sold: owned.sold, todayRevenue: today.revenue, todaySold: today.sold };
  }

  /** Does what the screen asked; close is true when the screen should shut, after a teleport or a new car. */
  act(action: StoreAction, driving: Vehicle | null): { note: string; close: boolean } {
    const screen = this.screen;
    const id = screen && screen.kind !== 'elevator' ? screen.id : '';
    const note = (text: string, close = false) => ({ note: text, close });
    switch (action.kind) {
      case 'buyHome':
        return note(this.homes.buy(id));
      case 'upgradeHome':
        return note(this.homes.upgrade(id));
      case 'sellHome': {
        const sold = this.homes.sell(id);
        this.dropGone();
        return note(sold);
      }
      case 'buyStore':
        return note(this.ledger.buyStore(id));
      case 'sellStore':
        return note(this.ledger.sellStore(id));
      case 'upgrade':
        return note(this.ledger.upgrade(id));
      case 'marketing':
        return note(this.ledger.marketing(id));
      case 'restock':
        return note(this.ledger.orderRestock(id));
      case 'takeProfits':
        return note(this.ledger.takeProfits(id));
      case 'hireManager':
        return note(this.ledger.hireManager(id));
      case 'fireManager':
        return note(this.ledger.fireManager(id));
      case 'buyItem':
        return note(this.ledger.buyItem(id, action.slot).note);
      case 'floor':
        return this.ride(action.floor);
      case 'buyCar':
        return screen?.kind === 'car' ? this.buyCar(screen.id, screen.slot) : note('No car here');
      case 'buySpecial':
        return screen?.kind === 'special' ? this.buySpecial(screen.id, screen.car) : note('No car here');
      case 'repair':
        return this.repair(id, driving);
      case 'rebuild':
        return this.rebuild(id, action.car);
      case 'customize': {
        const vehicle = this.inBay(screen?.kind === 'repair' ? driving : null);
        const reason = vehicle ? this.customizeReason(vehicle) : 'Bring a car into the bay first';
        if (!vehicle || reason) return note(reason);
        this.open({ kind: 'customize', id, vehicle });
        return note('');
      }
      case 'hire':
        this.job.hired = true;
        return note('You are on the Misters Pizza delivery team. Start a delivery whenever you like');
      case 'quit':
        this.job.hired = false;
        this.endDelivery();
        return note('You left the delivery job');
      case 'deliver':
        return this.deliver();
      case 'cancelDelivery':
        this.endDelivery();
        return note('Delivery cancelled');
      default:
        return note('');
    }
  }

  private ride(floor: number): { note: string; close: boolean } {
    const loaded = this.loaded;
    const layout = loaded?.plan.floors[floor];
    if (!loaded || !layout) return { note: 'No such floor', close: false };
    const plan = loaded.plan;
    if (floor !== loaded.floor) {
      this.load(plan, floor);
      audio.play('city.elevator', { delay: ELEVATOR_DOORS });
    }
    const spot = toWorld(plan.frame, layout.call.s, layout.call.v, layout.y + 0.02);
    this.pending.teleport = { spot, heading: plan.frame.heading + Math.PI };
    return { note: '', close: true };
  }

  private buyCar(id: string, slot: number): { note: string; close: boolean } {
    const front = this.fronts.get(id);
    const model = CAR_MODELS[this.ledger.itemAt(id, slot) ?? -1];
    const bay = front?.plan.bay;
    if (!front || !model || !bay) return { note: 'That car has gone', close: false };
    const paint = showroomPaint(id, slot, this.ledger.generation(id, slot));
    const bought = this.ledger.buyItem(id, slot);
    if (!bought.item) return { note: bought.note, close: false };
    const spot = toWorld(front.plan.frame, bay.s, bay.v);
    const vehicle = this.owned.buy(model, paint, spot.x, spot.z, front.plan.frame.heading + bay.heading);
    this.pending.enter = vehicle;
    audio.play('vehicles.showroomRev');
    this.announce(`The ${CAR_STATS[model].name} is yours. Drive it out the door`);
    return { note: '', close: true };
  }

  private special(car: SpecialCar): Vehicle | null {
    return this.fleet.ofKind(car);
  }

  /** Standard sells the special car once; Sandbox hands it over free, fixed up, every time. Either way it waits in the bay. */
  private buySpecial(id: string, car: SpecialCar): { note: string; close: boolean } {
    const front = this.fronts.get(id);
    const bay = front?.plan.bay;
    const vehicle = this.special(car);
    if (!front || !bay || !vehicle) return { note: 'That car has gone', close: false };
    const free = this.economy.hasCar(car);
    if (!free && !this.economy.buyCar(car)) return { note: `You need ${formatMoney(SPECIAL_CAR_PRICES[car])} for the ${vehicle.spec.name}`, close: false };
    const spot = toWorld(front.plan.frame, bay.s, bay.v);
    this.fleet.summon(vehicle, spot.x, spot.z, front.plan.frame.heading + bay.heading);
    if (vehicle.wrecked || vehicle.damage > 0) vehicle.repair();
    this.pending.enter = vehicle;
    audio.play('vehicles.showroomRev');
    this.announce(`The ${vehicle.spec.name} is ${free ? 'all yours' : 'yours'}. Drive it out the door`);
    return { note: '', close: true };
  }

  /** The player's cars lying wrecked anywhere in the city or towed off it, which this mechanic can bring back. */
  private wrecks(id: string): StoreView['rebuild'] {
    const owner = this.ledger.owned.has(id);
    const specials = SPECIAL_CARS.flatMap((car) => {
      const vehicle = this.special(car);
      if (!vehicle?.wrecked || !this.economy.hasCar(car)) return [];
      return [{ id: `special:${car}`, name: vehicle.spec.name, price: rebuildPrice(owner), towed: false }];
    });
    const cars = this.owned.waiting().map(({ index, record, vehicle }) => ({
      id: `car:${index}`,
      name: record.model === 'starter' ? ownedCarName(record.model) : vehicle.spec.name.toLowerCase(),
      price: rebuyPrice(record.model, owner),
      towed: record.lost,
    }));
    return [...specials, ...cars];
  }

  /** Brings a wrecked or towed car of the player's into this mechanic's bay as good as new. */
  private rebuild(id: string, key: string): { note: string; close: boolean } {
    const wreck = this.wrecks(id).find((candidate) => candidate.id === key);
    const loaded = this.loaded;
    const bay = loaded?.plan.floors[loaded.floor]?.garage;
    if (!wreck) return { note: 'Nothing to tow', close: false };
    if (!loaded || !bay) return { note: 'The tow truck needs the mechanic bay', close: false };
    const special = SPECIAL_CARS.find((car) => key === `special:${car}`);
    const vehicle = special ? this.special(special) : null;
    const blocking = this.inBay(null);
    if (blocking && blocking !== vehicle) return { note: 'Clear the bay first', close: false };
    if (!this.economy.spend(wreck.price)) return { note: `You need ${formatMoney(wreck.price)} to ${wreck.towed ? 'buy it back' : 'tow and rebuild it'}`, close: false };
    const spot = toWorld(loaded.plan.frame, bay.s, bay.v);
    const heading = loaded.plan.frame.heading + bay.heading;
    if (vehicle) {
      this.fleet.summon(vehicle, spot.x, spot.z, heading);
      vehicle.repair();
    } else this.owned.bringBack(Number(key.slice('car:'.length)), spot.x, spot.z, heading);
    audio.play('vehicles.wrench');
    this.announce(`The ${wreck.name} is ${wreck.towed ? 'bought back' : 'rebuilt'} and waiting in the bay`);
    return { note: '', close: true };
  }

  /** The starter car, for a game that does not have one yet: parked across from the spawn, just east of the ballpark gates. */
  giveStarter(): Vehicle | null {
    if (this.owned.has('starter')) return null;
    const spec = vehicleSpec('starter');
    return this.owned.buy('starter', spec.colors[0] ?? '#b38a58', STARTER_SPOT.x, STARTER_SPOT.z, STARTER_SPOT.heading);
  }

  private repair(id: string, driving: Vehicle | null): { note: string; close: boolean } {
    const vehicle = this.inBay(driving);
    if (!vehicle) return { note: 'Bring a vehicle into the bay first', close: false };
    if (this.writtenOff(vehicle)) return { note: 'The mechanic cannot save this one', close: false };
    const price = this.repairCost(id, vehicle);
    if (price <= 0) return { note: 'Nothing to fix', close: false };
    if (!this.economy.spend(price)) return { note: `You need ${formatMoney(price)} for the repair`, close: false };
    vehicle.repair();
    audio.play('vehicles.wrench');
    this.announce(`The ${vehicle.spec.name} is good as new`);
    return { note: `Fixed for ${formatMoney(price)}`, close: true };
  }

  private deliver(): { note: string; close: boolean } {
    const front = this.pizzaFront;
    if (!this.job.hired) return { note: 'Get the job first', close: false };
    if (this.job.active) return { note: 'Finish the delivery you have first', close: false };
    if (!front || !this.job.start(front.plan.record.building)) return { note: 'No orders right now. Try again in a moment', close: false };
    const door = (this.job.active as Delivery | null)?.door;
    if (door) this.navigation.setDestination({ x: door.x, z: door.z, label: 'Pizza delivery', source: DELIVERY, exact: true, radius: ARRIVE_REACH });
    this.announce(`Pizza up! Follow the route on the map. Pays ${formatMoney(this.job.payout)} if you hurry`);
    return { note: '', close: true };
  }

  state(): StoresState {
    return {
      owned: [...this.ledger.owned.values()].map((store) => ({ ...store, stock: [...store.stock], items: [...store.items], marketingLeft: Math.round(store.marketingLeft), manager: { ...store.manager } })),
      savedAt: Math.round(Date.now() / 1000),
      cars: this.owned.state(),
      specialLooks: { ...this.specialLooks },
      bag: { ...this.ledger.bag },
      job: { hired: this.job.hired, deliveries: this.job.deliveries },
    };
  }

  homesState(): HomesState {
    return this.homes.state();
  }

  /** Owned homes come back after the saved vehicle poses, so clearing their driveways leaves moved cars alone. */
  restoreHomes(saved: HomesState) {
    this.homes.restore(saved);
  }

  /** Brings back owned stores, cars and the job; cars join the fleet here, before the saved vehicle poses are applied. */
  restore(saved: StoresState) {
    const refund = this.ledger.restore(saved.owned, saved.bag);
    if (refund > 0) this.announce(`The city rebuilt some of your stores and paid you back ${formatMoney(refund)}`);
    const spot = this.pizzaFront?.plan.frame ?? { x: 0, z: 0 };
    this.owned.restore(saved.cars, spot.x, spot.z);
    this.specialLooks = { ...saved.specialLooks };
    for (const car of SPECIAL_CARS) {
      const look = saved.specialLooks[car];
      const vehicle = this.special(car);
      if (!look || !vehicle) continue;
      vehicle.look = look;
      if (vehicle.object) vehicle.restyle(look);
      else this.fleet.wake(vehicle);
    }
    this.job.hired = saved.job.hired;
    this.job.deliveries = saved.job.deliveries;
    if (saved.savedAt === null) return;
    const away = THREE.MathUtils.clamp(Date.now() / 1000 - saved.savedAt, 0, OFFLINE_CAP_SECONDS);
    const { made, restocked } = this.ledger.catchUp(away);
    if (made > 0) this.announce(`While you were away your stores took ${formatMoney(made)}${restocked > 0 ? ' and your managers restocked the walls' : ''}. Take the profits at each store`);
  }
}
