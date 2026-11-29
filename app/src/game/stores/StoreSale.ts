/** One item an owned store sold on its own, or a restock its manager made, for the sale feed. */
export interface StoreSale {
  storeId: string;
  store: string;
  item: string;
  /** What went into the store's cash, after any manager's cut; for a restock, what it cost. */
  amount: number;
  /** Set on a manager's restock: the units it put back on the wall. */
  restocked?: number;
}
