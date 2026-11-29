import type { Stat } from '@owbs/shared';

export const STATIONS = ['bench', 'treadmill', 'cage', 'mound'] as const;
export type Station = (typeof STATIONS)[number];

export const STATION_STAT: Record<Station, Stat> = {
  bench: 'strength',
  treadmill: 'speed',
  cage: 'contact',
  mound: 'control',
};

export const STATION_NAMES: Record<Station, string> = {
  bench: 'Bench press',
  treadmill: 'Treadmill',
  cage: 'Batting cage',
  mound: 'Bullpen mound',
};
