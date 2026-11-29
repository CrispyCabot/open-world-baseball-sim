/** Which crime screen is open: the Sketchy Shop's counter, the home phone, or the cell at the police station. */
export type CrimeScreen = 'sketchy' | 'phone' | 'jail';

/** What a crime screen shows. reason says why the fixer cannot be called right now, or is empty when they can; clearPrice is their fee. */
export interface CrimeView {
  screen: CrimeScreen;
  level: number;
  loot: { id: string; name: string; count: number; offer: number }[];
  lootTotal: number;
  itemShare: number;
  carShare: number;
  gun: boolean;
  gunPrice: number;
  reason: string;
  bail: number;
  clearPrice: number;
}
