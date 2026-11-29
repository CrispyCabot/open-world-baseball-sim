export const SOUND_BUSES = ['effects', 'ambience', 'ui'] as const;
export type SoundBus = (typeof SOUND_BUSES)[number];
