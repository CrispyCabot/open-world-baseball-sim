/** What the home screen shows: the home for sale, or the one the player owns with its tiers and garage. */
export interface HomeView {
  address: string;
  owned: boolean;
  price: number;
  size: string;
  tier: number;
  tierName: string;
  tiers: { name: string; price: number; spots: number; blurb: string; current: boolean }[];
  upgradePrice: number | null;
  spots: number;
  capacity: number;
  parked: string[];
  /** What selling an owned home pays back: everything spent on it. */
  refund: number;
  /** Why an owned home cannot be sold yet, or an empty string. */
  sellReason: string;
}
