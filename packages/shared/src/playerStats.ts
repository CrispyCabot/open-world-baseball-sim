import { z } from 'zod';

export const STATS = ['strength', 'contact', 'speed', 'control'] as const;
export type Stat = (typeof STATS)[number];

export const MIN_STAT = 1;
export const MAX_STAT = 100;
/** Where every player starts; at this level each stat leaves the game's base tuning exactly as it is. */
export const DEFAULT_STAT = 20;

export const STAT_NAMES: Record<Stat, string> = {
  strength: 'Strength',
  contact: 'Contact',
  speed: 'Speed',
  control: 'Control',
};

/** Every stat's effect climbs slowly at first and steeply toward the top, where it gets a bit ridiculous. */
export const STAT_BLURBS: Record<Stat, string> = {
  strength: 'Bat speed, so how hard and far a hit goes, and how hard you pitch and throw. Trained on the weight room bench press.',
  contact: 'Multiplies the size of the bat on top of the batting difficulty, so the ball is easier to meet. Trained in the batting cages.',
  speed: 'How fast you walk, sprint and dive, on foot, in the field and on the bases. Trained on the weight room treadmill.',
  control: 'How close your pitches go to where you aim: how far the aim is knocked off your spot as you start the delivery and how much the pitch strays at release. Trained on the bullpen mound.',
};

const stat = z.number().finite().min(MIN_STAT).max(MAX_STAT).default(DEFAULT_STAT);

/** A player's baseball stats, each from MIN_STAT to MAX_STAT; trained values carry a decimal. */
export const playerStatsSchema = z.object({ strength: stat, contact: stat, speed: stat, control: stat });
export type PlayerStats = z.infer<typeof playerStatsSchema>;

export const DEFAULT_PLAYER_STATS: Readonly<PlayerStats> = { strength: DEFAULT_STAT, contact: DEFAULT_STAT, speed: DEFAULT_STAT, control: DEFAULT_STAT };
