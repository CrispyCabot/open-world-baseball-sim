import type { LoopDefinition } from './LoopDefinition.js';
import type { SoundDefinition } from './SoundDefinition.js';

/** What each file in `sounds/` exports: its one-shots and loops by their full names, such as `ui.press`. */
export interface SoundLibrary {
  sounds?: Record<string, SoundDefinition>;
  loops?: Record<string, LoopDefinition>;
}
