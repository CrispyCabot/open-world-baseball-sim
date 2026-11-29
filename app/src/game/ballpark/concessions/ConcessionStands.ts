import {
  CONCESSION_ITEMS,
  CONCESSION_LEVEL_COUNT,
  CONCESSION_LEVELS,
  CONCESSION_MENU,
  CONCESSION_SIGNATURES,
  CONCESSION_STARTER,
  CONCESSIONS,
  OFFLINE_CAP_SECONDS,
  concessionDefaultPrice,
  concessionDemand,
  concessionFairPrice,
  concessionFoodCost,
  concessionMaxPrice,
  formatMoney,
  tierIndex,
  type ConcessionItemId,
  type ConcessionStand,
  type ConcessionsState,
  type StadiumTier,
} from '@owbs/shared';
import * as THREE from 'three';
import { bake } from '../../bake.js';
import { disposeTree } from '../../dispose.js';
import type { Economy } from '../../Economy.js';
import type { SaleListener } from '../../stores/SaleListener.js';
import type { PointOfInterest } from '../../worldmap/PointOfInterest.js';
import type { CrowdSpot } from '../crowd/CrowdSpot.js';
import { HOME, toField } from '../field.js';
import type { ManagementStep } from '../management/ManagementStep.js';
import { ParkBuilder } from '../management/ParkBuilder.js';
import { TIER_LOOKS } from '../management/tiers.js';
import type { ConcessionAction } from './ConcessionAction.js';
import type { ConcessionView } from './ConcessionView.js';
import type { StandSpot } from './StandSpot.js';
import { dressStand, standVendors } from './standDressing.js';

const REACH_SIDE = 2.2;
const REACH_NEAR = 0.9;
const REACH_FAR = 3.2;
const REACH_UP = 1.3;
const WHERE: Record<string, string> = {
  first: 'first base concourse',
  third: 'third base concourse',
  right: 'right field food court',
  left: 'left field food court',
};

function now(): number {
  return Date.now() / 1000;
}

function titleCase(text: string): string {
  return text
    .toLowerCase()
    .split(' ')
    .map((word) => (word.charAt(0).toUpperCase() + word.slice(1)).replace(/^Bbq$/, 'BBQ'))
    .join(' ');
}

function withArticle(word: string): string {
  return `${/^[AEIOU]/.test(word) ? 'an' : 'a'} ${word}`;
}

function blank(id: string, menu: ConcessionItemId[], day: number): ConcessionStand {
  return { id, level: 0, menu, prices: {}, spent: 0, cash: 0, revenue: 0, foodCost: 0, sold: 0, day, dayRevenue: 0, daySold: 0 };
}

/**
 * The ballpark's concession stands as businesses: each stall in the park is a stand with a level, a menu and prices.
 * Fans walking by and, far more, fans at a game buy from it on game time, fewer the more it charges over what they
 * expect, up to what its counter can serve; takings wait in its cash like a city store's.
 */
export class ConcessionStands {
  readonly group = new THREE.Group();
  onSale: SaleListener = () => {};
  /** A stand screen wants to open. */
  onOpen: () => void = () => {};
  /** Fans at a game right now and whether one is on, set by the game each frame from the crowd. */
  fans = 0;
  gameOn = false;
  private tier: StadiumTier = 'sandlot';
  private spots: StandSpot[] = [];
  private readonly stands = new Map<string, ConcessionStand>();
  private readonly progress = new Map<string, number>();
  private dressing: THREE.Group | null = null;
  private open: StandSpot | null = null;
  private day: number | null = null;
  private savedAt: number | null = null;
  private readonly local = new THREE.Vector3();
  /** The vendors to put behind the counters, redone whenever a stand levels up or the park changes. */
  vendors: CrowdSpot[] = [];
  onVendors: (vendors: CrowdSpot[]) => void = () => {};

  constructor(private readonly economy: Economy) {}

  /** Takes on the stalls of the park as built; each spot keeps its saved stand, and a new one starts at the base level. */
  setTier(tier: StadiumTier) {
    this.tier = tier;
    this.spots = TIER_LOOKS[tier].pieces.flatMap((piece): StandSpot[] =>
      piece.kind === 'stall' ? [{ spot: piece.spot, sign: piece.text, x: piece.x, y: piece.y, z: piece.z, turn: piece.turn }] : [],
    );
    for (const spot of this.spots) this.settle(spot);
    if (this.open && !this.spots.includes(this.open)) this.open = null;
    this.redress();
  }

  /** Gives a spot its stand, with this park's signature on its menu in place of any other. */
  private settle(spot: StandSpot) {
    const signature = CONCESSION_SIGNATURES[spot.sign];
    const stand = this.stands.get(spot.spot) ?? blank(spot.spot, [signature, CONCESSION_STARTER], this.day ?? 0);
    const menu = stand.menu.filter((item) => item === signature || (!CONCESSION_MENU[item].signature && tierIndex(CONCESSION_MENU[item].tier) <= tierIndex(this.tier)));
    stand.menu = [signature, ...menu.filter((item) => item !== signature)].slice(0, this.slots(stand));
    this.stands.set(spot.spot, stand);
  }

  private slots(stand: ConcessionStand): number {
    return CONCESSION_LEVELS.slots[stand.level] ?? 1;
  }

  private redress() {
    if (this.dressing) {
      this.group.remove(this.dressing);
      disposeTree(this.dressing);
      this.dressing = null;
    }
    const builder = new ParkBuilder();
    const palette = TIER_LOOKS[this.tier].palette;
    const vendors: CrowdSpot[] = [];
    for (const spot of this.spots) {
      const level = this.stands.get(spot.spot)?.level ?? 0;
      dressStand(builder, spot, level, palette);
      vendors.push(...standVendors(spot, level));
    }
    bake(builder.group);
    this.dressing = builder.group;
    this.group.add(this.dressing);
    this.vendors = vendors;
    this.onVendors(vendors);
  }

  private priceOf(stand: ConcessionStand, item: ConcessionItemId): number {
    return stand.prices[item] ?? concessionDefaultPrice(item, this.tier);
  }

  /** Sales a 1x minute fans want of each menu item at its price right now. */
  private wants(stand: ConcessionStand): number[] {
    const footfall = CONCESSIONS.walkUp + (this.gameOn ? (this.fans * CONCESSIONS.appetite) / Math.max(1, this.spots.length) : 0);
    return stand.menu.map((item) => footfall * CONCESSION_MENU[item].appeal * concessionDemand(this.priceOf(stand, item), concessionFairPrice(item, stand.level, this.tier, this.gameOn)));
  }

  private service(stand: ConcessionStand): number {
    return CONCESSION_LEVELS.service[stand.level] ?? 1;
  }

  /** Runs every stand on by seconds of store time, the same clock as the city's stores. */
  trade(seconds: number, day: number) {
    this.day = day;
    for (const spot of this.spots) {
      const stand = this.stands.get(spot.spot);
      if (!stand) continue;
      const wants = this.wants(stand);
      const wanted = wants.reduce((sum, want) => sum + want, 0);
      let progress = (this.progress.get(spot.spot) ?? Math.random()) + (Math.min(wanted, this.service(stand)) * seconds) / 60;
      while (progress >= 1) {
        progress -= 1;
        this.sell(stand, wants, wanted);
      }
      this.progress.set(spot.spot, progress);
    }
  }

  private sell(stand: ConcessionStand, wants: number[], wanted: number, quiet = false) {
    let roll = Math.random() * wanted;
    let index = 0;
    while (index < wants.length - 1 && roll >= (wants[index] ?? 0)) roll -= wants[index++] ?? 0;
    const item = stand.menu[index];
    if (!item) return;
    const price = this.priceOf(stand, item);
    const cost = concessionFoodCost(item);
    if (this.day !== null && stand.day !== this.day) {
      stand.day = this.day;
      stand.dayRevenue = 0;
      stand.daySold = 0;
    }
    stand.cash += price - cost;
    stand.revenue += price;
    stand.foodCost += cost;
    stand.sold++;
    stand.dayRevenue += price;
    stand.daySold++;
    if (!quiet) this.onSale({ storeId: 'concessions', store: 'Concessions', item: CONCESSION_MENU[item].name, amount: price - cost });
  }

  /** The stand whose counter the player is at, if any. */
  private at(position: THREE.Vector3): StandSpot | null {
    const at = toField(position, this.local);
    for (const spot of this.spots) {
      if (Math.abs(at.y - spot.y) > REACH_UP) continue;
      const dx = at.x - spot.x;
      const dz = at.z - spot.z;
      const cos = Math.cos(spot.turn);
      const sin = Math.sin(spot.turn);
      const across = dx * cos - dz * sin;
      const out = dx * sin + dz * cos;
      if (Math.abs(across) < REACH_SIDE && out > REACH_NEAR && out < REACH_FAR) return spot;
    }
    return null;
  }

  walk(position: THREE.Vector3, interact: boolean): ManagementStep {
    const spot = this.at(position);
    if (!spot || !this.economy.owns('ballpark')) return { prompt: '', used: false };
    if (interact) {
      this.open = spot;
      this.onOpen();
      return { prompt: '', used: true };
    }
    return { prompt: `E  Run the ${titleCase(spot.sign)} stand`, used: false };
  }

  close() {
    this.open = null;
  }

  private title(spot: StandSpot): string {
    return `${titleCase(spot.sign)} stand`;
  }

  private where(spot: StandSpot): string {
    const side = WHERE[spot.spot.split('-')[0] ?? ''] ?? 'the ballpark';
    return side.charAt(0).toUpperCase() + side.slice(1);
  }

  private parkCash(): number {
    return this.spots.reduce((sum, spot) => sum + (this.stands.get(spot.spot)?.cash ?? 0), 0);
  }

  view(): ConcessionView | null {
    const spot = this.open;
    const stand = spot ? this.stands.get(spot.spot) : undefined;
    if (!spot || !stand) return null;
    const wants = this.wants(stand);
    const slots = this.slots(stand);
    const today = this.day === null || stand.day === this.day;
    const levels = CONCESSION_LEVELS.names.map((name, n) => ({
      name,
      price: CONCESSION_LEVELS.price[n] ?? 0,
      service: CONCESSION_LEVELS.service[n] ?? 0,
      quality: CONCESSION_LEVELS.quality[n] ?? 1,
      slots: CONCESSION_LEVELS.slots[n] ?? 0,
      done: n <= stand.level,
      current: n === stand.level,
    }));
    const options = CONCESSION_ITEMS.filter((item) => !CONCESSION_MENU[item].signature && !stand.menu.includes(item)).flatMap((item) => {
      const entry = CONCESSION_MENU[item];
      if (tierIndex(entry.tier) > tierIndex(this.tier)) return [];
      const reason =
        entry.level > stand.level
          ? `Needs ${withArticle(CONCESSION_LEVELS.names[entry.level] ?? '')} stand`
          : stand.menu.length >= slots
            ? 'The menu is full: upgrade the stand or take an item off'
            : this.economy.money + stand.cash < entry.addCost
              ? 'Not enough money'
              : '';
      return [{ id: item, name: entry.name, price: concessionDefaultPrice(item, this.tier), cost: entry.addCost, canAdd: reason === '', reason }];
    });
    return {
      title: this.title(spot),
      where: this.where(spot),
      money: this.economy.money,
      level: stand.level,
      levels,
      upgradePrice: CONCESSION_LEVELS.price[stand.level + 1] ?? null,
      service: this.service(stand),
      wanted: Math.round(wants.reduce((sum, want) => sum + want, 0) * 10) / 10,
      fans: this.gameOn ? this.fans : 0,
      gameOn: this.gameOn,
      menu: stand.menu.map((item, n) => ({
        id: item,
        name: CONCESSION_MENU[item].name,
        price: this.priceOf(stand, item),
        fair: Math.round(concessionFairPrice(item, stand.level, this.tier, this.gameOn) * 10) / 10,
        foodCost: Math.round(concessionFoodCost(item) * 100) / 100,
        wanted: Math.round((wants[n] ?? 0) * 10) / 10,
        signature: CONCESSION_MENU[item].signature,
        min: 1,
        max: concessionMaxPrice(item),
      })),
      slots,
      options,
      books: {
        cash: stand.cash,
        todayRevenue: today ? stand.dayRevenue : 0,
        todaySold: today ? stand.daySold : 0,
        revenue: stand.revenue,
        foodCost: stand.foodCost,
        spent: stand.spent,
        profit: stand.revenue - stand.foodCost - stand.spent,
        sold: stand.sold,
      },
      parkCash: this.parkCash(),
      stands: this.spots.length,
    };
  }

  /** Pays from the stand's cash first, then the player's money. */
  private pay(stand: ConcessionStand, price: number): boolean {
    const fromStand = Math.min(stand.cash, price);
    if (!this.economy.spend(price - fromStand)) return false;
    stand.cash -= fromStand;
    stand.spent += price;
    return true;
  }

  act(action: ConcessionAction): string {
    const spot = this.open;
    const stand = spot ? this.stands.get(spot.spot) : undefined;
    if (!spot || !stand) return 'Walk up to a stand first';
    if (action.kind === 'takeAll') {
      const total = this.parkCash();
      if (total <= 0) return 'No takings at any stand yet';
      for (const each of this.spots) {
        const other = this.stands.get(each.spot);
        if (other) other.cash = 0;
      }
      this.economy.money += total;
      return `Took ${formatMoney(total)} from ${this.spots.length} stands`;
    }
    if (action.kind === 'takeProfits') {
      if (stand.cash <= 0) return 'No takings to take yet';
      const cash = stand.cash;
      this.economy.money += cash;
      stand.cash = 0;
      return `Took ${formatMoney(cash)} from the ${this.title(spot).toLowerCase()}`;
    }
    if (action.kind === 'upgrade') {
      const price = CONCESSION_LEVELS.price[stand.level + 1];
      if (price === undefined || stand.level >= CONCESSION_LEVEL_COUNT - 1) return 'This stand is fully upgraded';
      if (!this.pay(stand, price)) return `You need ${formatMoney(price - stand.cash)} more for the upgrade`;
      stand.level++;
      this.redress();
      return `Upgraded to ${withArticle(CONCESSION_LEVELS.names[stand.level] ?? '')} stand: it serves ${this.service(stand)} a minute and fans pay more`;
    }
    const { item } = action;
    const entry = CONCESSION_MENU[item];
    if (action.kind === 'price') {
      if (!stand.menu.includes(item)) return `${entry.name} is not on the menu`;
      const price = Math.round(THREE.MathUtils.clamp(action.price, 1, concessionMaxPrice(item)));
      stand.prices[item] = price;
      return '';
    }
    if (action.kind === 'remove') {
      if (entry.signature) return `${entry.name} is what this stand is known for, so it stays on the menu`;
      stand.menu = stand.menu.filter((other) => other !== item);
      delete stand.prices[item];
      return `${entry.name} is off the menu`;
    }
    const option = this.view()?.options.find((other) => other.id === item);
    if (!option) return `${entry.name} cannot be sold here`;
    if (!option.canAdd) return option.reason;
    if (!this.pay(stand, entry.addCost)) return 'Not enough money';
    stand.menu.push(item);
    return `${entry.name} is on the menu${entry.addCost > 0 ? ` for ${formatMoney(entry.addCost)} of kit` : ''}`;
  }

  /** One map point for each stand in the park. */
  mapPoints(): PointOfInterest[] {
    if (!this.economy.owns('ballpark')) return [];
    return this.spots.map((spot) => ({
      id: `stand:${spot.spot}`,
      kind: 'concession',
      label: this.title(spot),
      detail: `${this.where(spot)}, ${CONCESSION_LEVELS.names[this.stands.get(spot.spot)?.level ?? 0]}`,
      x: HOME.x + spot.x,
      z: HOME.z + spot.z,
    }));
  }

  state(): ConcessionsState {
    return { stands: [...this.stands.values()].map((stand) => ({ ...stand, menu: [...stand.menu], prices: { ...stand.prices } })), savedAt: Math.round(now()) };
  }

  /** Brings saved stands back; the park's own setTier then places them. Time away trades with walk-up fans only. */
  restore(saved: ConcessionsState) {
    this.stands.clear();
    for (const stand of saved.stands) this.stands.set(stand.id, { ...stand, menu: [...new Set(stand.menu)], prices: { ...stand.prices } });
    this.savedAt = saved.savedAt;
  }

  /** Trades the time since the save, at the 1x pace and with no game on, once the park's stands are placed; returns what it made. */
  catchUp(): number {
    const savedAt = this.savedAt;
    this.savedAt = null;
    if (savedAt === null || this.spots.length === 0) return 0;
    const away = THREE.MathUtils.clamp(now() - savedAt, 0, OFFLINE_CAP_SECONDS);
    const gameOn = this.gameOn;
    this.gameOn = false;
    let made = 0;
    for (const spot of this.spots) {
      const stand = this.stands.get(spot.spot);
      if (!stand) continue;
      const wants = this.wants(stand);
      const wanted = wants.reduce((sum, want) => sum + want, 0);
      const sales = Math.floor((Math.min(wanted, this.service(stand)) * away) / 60);
      const before = stand.cash;
      for (let n = 0; n < sales; n++) this.sell(stand, wants, wanted, true);
      made += stand.cash - before;
    }
    this.gameOn = gameOn;
    return made;
  }
}
