/** How a tier's light towers are built: the mast, how big the lamp bank is and the extras that come with the bigger parks. */
export interface LightTowerStyle {
  height: number;
  mast: 'wood' | 'pole' | 'monopole' | 'lattice' | 'pylon';
  /** Lamps across and up the bank. */
  columns: number;
  rows: number;
  /** Size of the glow sprite over the bank while the lights are on. */
  halo: number;
  /** A railed walkway along the front of the bank. */
  catwalk: boolean;
  /** A faint cone of light from each bank down to the field at night. */
  beam: boolean;
}
