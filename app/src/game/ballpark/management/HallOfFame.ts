import type { BuildingFrame } from '../../buildings/BuildingFrame.js';
import type { InteriorBuilder } from '../../buildings/InteriorBuilder.js';
import type { SignAtlas } from '../../buildings/SignAtlas.js';
import type { CareerBoard } from './CareerBoard.js';
import type { HallExhibit } from './HallExhibit.js';

/** The built inside of the hall of fame: its frame, meshes and colliders, the exhibits' captions and the career board. */
export interface HallOfFame {
  frame: BuildingFrame;
  builder: InteriorBuilder;
  exhibits: HallExhibit[];
  board: CareerBoard;
  atlases: SignAtlas[];
}
