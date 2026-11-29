/** One line of the sale feed: a store's sales gathered over a moment, with the one item's name when they were all alike, or its manager's restocks. */
export interface SaleFeedEntry {
  key: number;
  storeId: string;
  store: string;
  item: string | null;
  count: number;
  amount: number;
  /** Units a manager put back; 0 on a line of sales. */
  restocked: number;
  at: number;
}
