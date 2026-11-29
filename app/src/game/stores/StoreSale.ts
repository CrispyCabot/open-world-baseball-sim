/** One item an owned store sold on its own, for the sale feed. */
export interface StoreSale {
  storeId: string;
  store: string;
  item: string;
  amount: number;
}
