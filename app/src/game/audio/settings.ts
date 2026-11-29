import type { AudioSettings } from './AudioSettings.js';

const KEY = 'owbs:audio';

export const DEFAULT_AUDIO_SETTINGS: Readonly<AudioSettings> = { master: 0.8, effects: 0.8, ambience: 0.7, ui: 0.7, muted: false };

function level(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

export function cleanAudioSettings(raw: Partial<AudioSettings>): AudioSettings {
  const base = DEFAULT_AUDIO_SETTINGS;
  return {
    master: level(raw.master, base.master),
    effects: level(raw.effects, base.effects),
    ambience: level(raw.ambience, base.ambience),
    ui: level(raw.ui, base.ui),
    muted: typeof raw.muted === 'boolean' ? raw.muted : base.muted,
  };
}

export function loadAudioSettings(): AudioSettings {
  try {
    const saved = localStorage.getItem(KEY);
    return cleanAudioSettings(saved ? (JSON.parse(saved) as Partial<AudioSettings>) : {});
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function saveAudioSettings(settings: AudioSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    return;
  }
}
