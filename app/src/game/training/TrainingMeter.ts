/** A gauge on the training panel: a marker at value over a band to hit, both 0 to 1 along it. */
export interface TrainingMeter {
  vertical: boolean;
  value: number;
  band: [number, number];
}
