import type { CarLook } from '@owbs/shared';
import type { CrimeView } from '../crime/CrimeView.js';
import type { HomeView } from '../homes/HomeView.js';

/** What the store screen shows: a store to buy or run, a home, its wall, an elevator, a car on sale, a repair, the pizza job, the barber or a crime screen. */
export interface StoreView {
  title: string;
  subtitle: string;
  /** Set when the building stands on a ballpark plot: when it is torn down and that an owner must sell first. */
  plotNote: string;
  money: number;
  store: {
    name: string;
    kindName: string;
    owned: boolean;
    price: number;
    tier: number;
    tierName: string;
    tiers: { name: string; price: number; earnings: number; speed: number; current: boolean }[];
    upgradePrice: number | null;
    refund: number;
    stocked: number;
    capacity: number;
    restockPrice: number;
    restocking: boolean;
    marketingPrice: number;
    marketingLeft: number;
    saleSeconds: number;
    itemRange: [number, number];
    hourly: number;
    unitCost: number;
    /** An owned store's cash and takings; profit is takings less what restocks and managers cost, and float is cash a manager keeps for restocks. */
    books: { cash: number; float: number; revenue: number; restockSpent: number; managerPaid: number; profit: number; sold: number; todayRevenue: number; todaySold: number } | null;
    /** An owned store's manager: the fee, the cut of each sale's margin, when it restocks and any cash it is waiting for. */
    manager: { hired: boolean; name: string; fee: number; cut: number; restockBelow: number; short: number } | null;
  } | null;
  home: HomeView | null;
  items: { slot: number; name: string; price: number; count: number; carried: number }[];
  floors: { floor: number; label: string; current: boolean }[];
  car: { name: string; blurb: string; price: number; topSpeed: number; acceleration: number; steering: number; mass: number; toughness: number; boost: boolean; paint: string; special: boolean } | null;
  repair: { name: string; health: number; price: number; reason: string } | null;
  /** The player's cars that are wrecked somewhere or were towed away, which the mechanic on this screen can bring back. */
  rebuild: { id: string; name: string; price: number; towed: boolean }[];
  /** The car in the mechanic's bay and its saved look; editing is true while the customization editor is open. */
  garage: { name: string; saved: CarLook; owner: boolean; editing: boolean; reason: string; sport: boolean } | null;
  job: { hired: boolean; deliveries: number; active: boolean; payout: number; ownerBonus: number; owned: boolean } | null;
  /** True for a barbershop, whose screen is the appearance editor. */
  barber: boolean;
  /** The Sketchy Shop, the home phone or the jail cell. */
  crime: CrimeView | null;
}
