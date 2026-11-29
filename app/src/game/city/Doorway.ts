import type { BuildingRole } from '../buildings/BuildingRole.js';

/** The kind of building the player is inside: a city building by its role, an owned home, or one of the ballpark's rooms. */
export type Doorway = BuildingRole | 'home' | 'ballpark';
