/** A car the dealership sells: its price and how it drives. */
export interface CarStats {
  name: string;
  price: number;
  /** m/s */
  topSpeed: number;
  /** m/s^2 */
  acceleration: number;
  /** Most steering angle, in radians. */
  steering: number;
  /** kg */
  mass: number;
  /** Divides crash damage. */
  toughness: number;
  boost: boolean;
  blurb: string;
}
