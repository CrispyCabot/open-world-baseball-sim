/** How a tier dresses its bullpen, so it climbs with the stadium like the dugouts. */
export interface BullpenStyle {
  walls: 'chainLink' | 'padded' | 'glass';
  backstop: 'chainLink' | 'net' | 'glass';
  /** A bench along the wall by the plate, and a roof over it. */
  bench: 'none' | 'plank' | 'padded';
  roof: boolean;
  sign: 'none' | 'painted' | 'lit' | 'hologram';
  /** The lane's ground: bare dirt, or mown grass from plate to mound. */
  lane: 'dirt' | 'grass';
  /** Glowing rings round the mound and the plate. */
  glow: boolean;
  pad: string;
}
