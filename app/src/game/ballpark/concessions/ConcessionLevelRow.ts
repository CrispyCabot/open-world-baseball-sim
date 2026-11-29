/** One stand level on the upgrade ladder. */
export interface ConcessionLevelRow {
  name: string;
  price: number;
  service: number;
  quality: number;
  slots: number;
  done: boolean;
  current: boolean;
}
