import { AudioEngine } from './AudioEngine.js';

/** The game's one sound engine; import this rather than making another. */
export const audio = new AudioEngine();

if (typeof window !== 'undefined') audio.install(window);
