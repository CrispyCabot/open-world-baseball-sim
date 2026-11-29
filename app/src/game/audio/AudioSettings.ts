/** The player's sound levels, 0 to 1 each, kept on this device only. */
export interface AudioSettings {
  master: number;
  effects: number;
  ambience: number;
  ui: number;
  muted: boolean;
}
