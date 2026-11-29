import type { LoopDefinition } from './LoopDefinition.js';
import type { SoundDefinition } from './SoundDefinition.js';
import type { SoundLibrary } from './SoundLibrary.js';

const libraries = import.meta.glob<SoundLibrary>('./sounds/*.ts', { eager: true, import: 'library' });

function gather<T>(pick: (library: SoundLibrary) => Record<string, T> | undefined): Map<string, T> {
  const all = new Map<string, T>();
  for (const [file, library] of Object.entries(libraries)) {
    for (const [name, definition] of Object.entries(pick(library) ?? {})) {
      if (all.has(name)) console.warn(`Sound ${name} in ${file} is already defined elsewhere`);
      all.set(name, definition);
    }
  }
  return all;
}

/** Every file in `sounds/` that exports `library` adds its sounds here by itself; there is no list to edit. */
export const SOUNDS: ReadonlyMap<string, SoundDefinition> = gather((library) => library.sounds);
export const LOOPS: ReadonlyMap<string, LoopDefinition> = gather((library) => library.loops);
