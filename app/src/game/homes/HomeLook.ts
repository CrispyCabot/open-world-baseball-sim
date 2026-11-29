/** How one home tier is finished: the garage, the living room's surfaces and furniture, its lights and its extras. */
export interface HomeLook {
  door: { colour: string; trim: string };
  garage: { floor: string; roughness: number; lines: string; stops: string | null; strip: string | null; wall: string | null; workbench: boolean; cabinets: string | null };
  floor: { colour: string; roughness: number };
  wall: { colour: string; skirting: string };
  rug: string | null;
  bed: { width: number; frame: string; sheet: string; blanket: string; headboard: string | null; nightstands: boolean };
  kitchen: { cabinet: string; top: string; fridge: string; upper: boolean; island: boolean };
  sofa: { colour: string; cushion: string; length: number; armchair: boolean };
  tv: { size: number; stand: string };
  /** Ceiling light panels across the room, and a glowing strip along the top of the walls. */
  lights: number;
  cove: string | null;
  dining: boolean;
  plants: number;
  art: string[];
}
