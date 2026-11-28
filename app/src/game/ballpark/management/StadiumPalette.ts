/** The colours a tier's stands, buildings and grounds are built in. */
export interface StadiumPalette {
  concrete: string;
  seat: string;
  steel: string;
  roof: string;
  wall: string;
  glass: string;
  trim: string;
  /** Glowing trim along edges, or null for a tier without it. */
  glow: string | null;
  board: string;
  plaza: string;
  lawn: string;
}
