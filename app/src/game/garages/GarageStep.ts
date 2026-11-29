/** The next point to head for on the way to someone on another level of a garage; inside is false for its entrance from the street. */
export interface GarageStep {
  x: number;
  z: number;
  inside: boolean;
}
