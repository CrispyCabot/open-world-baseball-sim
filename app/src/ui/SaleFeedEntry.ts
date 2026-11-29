/** One line of the sale feed: a store's sales gathered over a moment, with the one item's name when they were all alike. */
export interface SaleFeedEntry {
  key: number;
  storeId: string;
  store: string;
  item: string | null;
  count: number;
  amount: number;
  at: number;
}
