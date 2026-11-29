import {
  CAR_MODELS,
  MARKETING_SECONDS,
  STORE_ECONOMY,
  STORE_ITEMS,
  STORE_KIND_NAMES,
  STORE_TIER_COUNT,
  formatMoney,
  marketingPrice,
  saleInterval,
  salePrice,
  storeTierPrice,
  unitCost,
  type OwnedStore,
  type StoreItem,
  ownable,
} from '@owbs/shared';
import { hashString } from '../buildings/hash.js';
import type { StoreFrontPlan } from '../buildings/StoreFrontPlan.js';
import type { Economy } from '../Economy.js';
import { dealerSpec } from './carSpecs.js';
import type { SaleListener } from './SaleListener.js';

/** Stores nobody owns put out new stock about this often, each slot on its own clock. */
const ROTATE_SECONDS = 600;

function now(): number {
  return Date.now() / 1000;
}

/**
 * Every store front's stock and money: what sits in each wall slot, the stores the player owns and what they earn.
 * Stores nobody owns are always full and rotate their stock over time; owned stores sell what is on the wall and need restocking.
 */
export class StoreLedger {
  readonly owned = new Map<string, OwnedStore>();
  bag: Record<string, number> = {};
  onSale: SaleListener = () => {};
  /** The game day sales count towards; null until the clock first ticks, so a restore's catch-up keeps each store's own day. */
  private day: number | null = null;
  private readonly fronts = new Map<string, StoreFrontPlan>();
  private readonly timers = new Map<string, number>();
  private readonly versions = new Map<string, number>();
  private readonly taken = new Map<string, Map<number, number>>();

  constructor(
    private readonly economy: Economy,
    fronts: readonly StoreFrontPlan[],
  ) {
    for (const front of fronts) this.fronts.set(front.id, front);
  }

  front(id: string): StoreFrontPlan | undefined {
    return this.fronts.get(id);
  }

  version(id: string): number {
    return this.versions.get(id) ?? 0;
  }

  private touch(id: string) {
    this.versions.set(id, this.version(id) + 1);
  }

  /** The rotation a slot of an unowned store is on, so its stock changes every so often. */
  private rotation(id: string, slot: number): number {
    return Math.floor((now() + (hashString(`${id}:${slot}`) % ROTATE_SECONDS)) / ROTATE_SECONDS);
  }

  /** A stable stock number for a slot, used to vary what it holds and how it looks. */
  generation(id: string, slot: number): number {
    const owned = this.owned.get(id);
    return owned ? owned.restocks : this.rotation(id, slot);
  }

  /** Picks the item a slot is filled with; a showroom bay only takes cars short enough for it. */
  private pick(front: StoreFrontPlan, slot: number, salt: number): number {
    const list = STORE_ITEMS[front.kind];
    const room = front.slots[slot]?.room;
    const fits = list.map((_, index) => index).filter((index) => front.kind !== 'car' || room === undefined || dealerSpec(CAR_MODELS[index] ?? 'zipHatch').length <= room);
    const choices = fits.length ? fits : [0];
    return choices[hashString(`${front.id}:${slot}:${salt}`) % choices.length] ?? 0;
  }

  /** The catalogue index in a slot, or null when the slot is empty. */
  itemAt(id: string, slot: number): number | null {
    const front = this.fronts.get(id);
    if (!front) return null;
    const owned = this.owned.get(id);
    if (owned) return (owned.stock[slot] ?? 0) > 0 ? (owned.items[slot] ?? 0) : null;
    const generation = this.rotation(id, slot);
    const taken = this.taken.get(id)?.get(slot);
    if (taken !== undefined) {
      if (taken === generation) return null;
      this.taken.get(id)?.delete(slot);
      this.touch(id);
    }
    return this.pick(front, slot, generation);
  }

  item(id: string, slot: number): StoreItem | null {
    const front = this.fronts.get(id);
    const index = this.itemAt(id, slot);
    return front && index !== null ? (STORE_ITEMS[front.kind][index] ?? null) : null;
  }

  units(id: string, slot: number): number {
    const owned = this.owned.get(id);
    if (owned) return owned.stock[slot] ?? 0;
    return this.itemAt(id, slot) === null ? 0 : STORE_ECONOMY[this.fronts.get(id)?.kind ?? 'grocery'].slotUnits;
  }

  capacity(id: string): number {
    const front = this.fronts.get(id);
    return front ? front.slots.length * STORE_ECONOMY[front.kind].slotUnits : 0;
  }

  stocked(id: string): number {
    const front = this.fronts.get(id);
    return front ? front.slots.reduce((sum, _, slot) => sum + this.units(id, slot), 0) : 0;
  }

  restockPrice(id: string): number {
    const front = this.fronts.get(id);
    return front ? (this.capacity(id) - this.stocked(id)) * unitCost(front.kind) : 0;
  }

  /** What one item costs the player here; an owner pays the wholesale price for their own stock. */
  priceOf(id: string, item: StoreItem): number {
    const front = this.fronts.get(id);
    return front && this.owned.has(id) ? Math.round(item.price * STORE_ECONOMY[front.kind].wholesale) : item.price;
  }

  private fill(owned: OwnedStore, front: StoreFrontPlan) {
    const units = STORE_ECONOMY[front.kind].slotUnits;
    front.slots.forEach((_, slot) => {
      if ((owned.stock[slot] ?? 0) <= 0) owned.items[slot] = this.pick(front, slot, owned.restocks * 101 + slot);
      owned.stock[slot] = units;
    });
  }

  buyStore(id: string): string {
    const front = this.fronts.get(id);
    if (!front) return 'No store here';
    if (this.owned.has(id)) return 'You already own this store';
    if (!ownable(front.kind)) return `${front.name} is not for sale`;
    const price = STORE_ECONOMY[front.kind].price;
    if (!this.economy.spend(price)) return `You need ${formatMoney(price)} to buy ${front.name}`;
    const owned: OwnedStore = {
      id,
      kind: front.kind,
      name: front.name,
      tier: 0,
      spent: price,
      stock: [],
      items: [],
      restocks: 0,
      marketingLeft: 0,
      restocking: false,
      cash: 0,
      revenue: 0,
      restockSpent: 0,
      sold: 0,
      day: this.day ?? 0,
      dayRevenue: 0,
      daySold: 0,
    };
    this.fill(owned, front);
    this.owned.set(id, owned);
    this.taken.delete(id);
    this.touch(id);
    return `You bought ${front.name}. It comes fully stocked`;
  }

  sellStore(id: string): string {
    const owned = this.owned.get(id);
    if (!owned) return 'You do not own this store';
    if (owned.restocking) return 'Wait for the delivery truck before you sell';
    this.economy.money += owned.spent + owned.cash;
    this.owned.delete(id);
    this.timers.delete(id);
    this.touch(id);
    return `Sold ${owned.name} for ${formatMoney(owned.spent)}${owned.cash > 0 ? `, plus the ${formatMoney(owned.cash)} it held` : ''}`;
  }

  upgradePrice(id: string): number | null {
    const owned = this.owned.get(id);
    if (!owned || owned.tier >= STORE_TIER_COUNT - 1) return null;
    return storeTierPrice(owned.kind, owned.tier + 1);
  }

  upgrade(id: string): string {
    const owned = this.owned.get(id);
    const price = this.upgradePrice(id);
    if (!owned || price === null) return 'Nothing left to upgrade';
    if (!this.economy.spend(price)) return `You need ${formatMoney(price)} for the upgrade`;
    owned.tier++;
    owned.spent += price;
    this.touch(id);
    return 'Upgraded. The room gets its new look and every sale earns more';
  }

  marketing(id: string): string {
    const owned = this.owned.get(id);
    if (!owned) return 'You do not own this store';
    const price = marketingPrice(owned.kind);
    if (!this.economy.spend(price)) return `You need ${formatMoney(price)} for a campaign`;
    owned.marketingLeft += MARKETING_SECONDS;
    return `Campaign running for ${Math.round(owned.marketingLeft / 60)} minutes`;
  }

  /** Pays for a restock, from the store's cash first and the rest from the player, and marks the store as waiting for its truck. */
  orderRestock(id: string): string {
    const owned = this.owned.get(id);
    if (!owned) return 'You do not own this store';
    if (owned.restocking) return 'A truck is already on its way';
    const price = this.restockPrice(id);
    if (price <= 0) return 'The shelves are already full';
    const fromStore = Math.min(owned.cash, price);
    if (!this.economy.spend(price - fromStore)) return `You need ${formatMoney(price - fromStore)} more to restock`;
    owned.cash -= fromStore;
    owned.restockSpent += price;
    owned.restocking = true;
    return `Restock ordered for ${formatMoney(price)}. Watch for the truck out front`;
  }

  /** Moves the cash a store holds into the player's money. */
  takeProfits(id: string): string {
    const owned = this.owned.get(id);
    if (!owned) return 'You do not own this store';
    if (owned.cash <= 0) return 'No profits to take yet';
    const cash = owned.cash;
    this.economy.money += cash;
    owned.cash = 0;
    return `Took ${formatMoney(cash)} from ${owned.name}`;
  }

  /** The truck has unloaded: every slot is topped up, and an empty one takes new stock. */
  delivered(id: string) {
    const owned = this.owned.get(id);
    const front = this.fronts.get(id);
    if (!owned || !front) return;
    owned.restocking = false;
    owned.restocks++;
    this.fill(owned, front);
    this.touch(id);
  }

  /** Takes one unit out of a slot for the player; returns the item, or null when there is nothing there or no money. */
  buyItem(id: string, slot: number): { item: StoreItem | null; note: string } {
    const front = this.fronts.get(id);
    const item = this.item(id, slot);
    if (!front || !item) return { item: null, note: 'That slot is empty' };
    const price = this.priceOf(id, item);
    if (!this.economy.spend(price)) return { item: null, note: `You need ${formatMoney(price)} for the ${item.name.toLowerCase()}` };
    const owned = this.owned.get(id);
    if (owned) owned.stock[slot] = Math.max(0, (owned.stock[slot] ?? 0) - 1);
    else if (front.kind === 'car' || front.kind === 'jewelry') {
      const taken = this.taken.get(id) ?? new Map<number, number>();
      taken.set(slot, this.rotation(id, slot));
      this.taken.set(id, taken);
    }
    if (front.kind !== 'car') this.bag[item.id] = (this.bag[item.id] ?? 0) + 1;
    this.touch(id);
    return { item, note: `Bought the ${item.name.toLowerCase()} for ${formatMoney(price)}` };
  }

  /** Sells one unit from a random filled slot of an owned store into the store's cash. */
  private sellOne(owned: OwnedStore, quiet = false): boolean {
    const filled = owned.stock.map((units, slot) => (units > 0 ? slot : -1)).filter((slot) => slot >= 0);
    const slot = filled[Math.floor(Math.random() * filled.length)];
    if (slot === undefined) return false;
    const item = STORE_ITEMS[owned.kind][owned.items[slot] ?? 0];
    owned.stock[slot] = (owned.stock[slot] ?? 1) - 1;
    const takings = salePrice(item?.price ?? 0, owned.tier);
    if (this.day !== null && owned.day !== this.day) {
      owned.day = this.day;
      owned.dayRevenue = 0;
      owned.daySold = 0;
    }
    owned.cash += takings;
    owned.revenue += takings;
    owned.dayRevenue += takings;
    owned.sold++;
    owned.daySold++;
    this.touch(owned.id);
    if (!quiet) this.onSale({ storeId: owned.id, store: owned.name, item: item?.name ?? 'Item', amount: takings });
    return true;
  }

  /** What a store took on the current game day. */
  today(owned: OwnedStore): { revenue: number; sold: number } {
    return this.day === null || owned.day === this.day ? { revenue: owned.dayRevenue, sold: owned.daySold } : { revenue: 0, sold: 0 };
  }

  /** Runs every owned store on by dt seconds of store time: real seconds times the clock's scale. */
  tick(dt: number, day: number) {
    this.day = day;
    for (const owned of this.owned.values()) {
      const marketing = owned.marketingLeft > 0;
      owned.marketingLeft = Math.max(0, owned.marketingLeft - dt);
      const interval = saleInterval(owned.kind, owned.tier, marketing);
      let timer = (this.timers.get(owned.id) ?? interval) - dt;
      while (timer <= 0) {
        timer += interval;
        if (!this.sellOne(owned)) timer = interval;
      }
      this.timers.set(owned.id, timer);
    }
  }

  /** Trades for time spent away from the game, campaigns first, without a sale feed; returns what it made. */
  catchUp(seconds: number): number {
    let made = 0;
    for (const owned of this.owned.values()) {
      const before = owned.revenue;
      const boosted = Math.min(owned.marketingLeft, seconds);
      owned.marketingLeft -= boosted;
      const sales = Math.floor(boosted / saleInterval(owned.kind, owned.tier, true) + (seconds - boosted) / saleInterval(owned.kind, owned.tier, false));
      for (let n = 0; n < sales && this.sellOne(owned, true); n++);
      made += owned.revenue - before;
      this.touch(owned.id);
    }
    return made;
  }

  /** Expected takings per hour of an owned store at a tier, while stocked; for the buy screen. */
  hourly(id: string, tier: number): number {
    const front = this.fronts.get(id);
    if (!front) return 0;
    const list = STORE_ITEMS[front.kind];
    const average = list.reduce((sum, item) => sum + salePrice(item.price, tier), 0) / Math.max(1, list.length);
    return Math.round((average * 3600) / saleInterval(front.kind, tier, false));
  }

  label(id: string): string {
    const front = this.fronts.get(id);
    return front ? `${front.name} (${STORE_KIND_NAMES[front.kind].toLowerCase()})` : '';
  }

  /**
   * Brings back saved stores, each slot's stock cut to what its shelf shows. One the city has rebuilt keeps going where
   * it can: a one-of-a-kind store moves to its new front; any other is sold back for everything spent on it and its cash, which this returns.
   */
  restore(saved: readonly OwnedStore[], bag: Record<string, number>): number {
    let refund = 0;
    for (const store of saved) {
      const id = this.successor(store);
      const front = id ? this.fronts.get(id) : undefined;
      if (!id || !front || this.owned.has(id)) {
        refund += store.spent + store.cash;
        continue;
      }
      const full = STORE_ECONOMY[front.kind].slotUnits;
      const stock = front.slots.map((_, slot) => Math.min(full, store.stock[slot] ?? 0));
      const owned: OwnedStore = { ...store, id, name: front.name, stock, items: front.slots.map((_, slot) => store.items[slot] ?? this.pick(front, slot, slot)) };
      this.owned.set(id, owned);
      if (owned.restocking) this.delivered(id);
    }
    this.bag = { ...bag };
    this.economy.money += refund;
    return refund;
  }

  private successor(store: OwnedStore): string | null {
    if (this.fronts.get(store.id)?.kind === store.kind) return store.id;
    const same = [...this.fronts.values()].filter((front) => front.kind === store.kind);
    return same.length === 1 && same[0] ? same[0].id : null;
  }
}
