/** What a kind of store costs and how it trades. */
export interface StoreEconomy {
  price: number;
  /** How many units one wall slot holds when it is full. */
  slotUnits: number;
  /** Seconds between sales at the base tier with no marketing. */
  saleSeconds: number;
  /** The share of an item's base price that restocking one unit costs. */
  wholesale: number;
}
