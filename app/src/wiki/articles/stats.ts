import {
  DEFAULT_STAT,
  FACILITY_NAMES,
  MAX_STAT,
  MAX_THIEVING_LEVEL,
  MIN_STAT,
  MIN_THIEVING_LEVEL,
  STATS,
  STAT_BLURBS,
  STAT_NAMES,
  STORE_KIND_NAMES,
  TRAINING_SESSION_FEES,
  formatMoney,
  gameModeRules,
  loseAfterSeconds,
  policeResponseSeconds,
} from '@owbs/shared';
import { statNote } from '../../game/stats/notes.js';
import { difficultyLabel } from '../../game/training/difficulty.js';
import { RECOVER_SECONDS, setGain } from '../../game/training/gains.js';
import { STATIONS, STATION_NAMES, STATION_STAT, type Station } from '../../game/training/stations.js';
import { list, table, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

const SHOWN_VALUES = [DEFAULT_STAT, 50, MAX_STAT];
const DIFFICULTY_LEVELS = [MIN_STAT, DEFAULT_STAT, 40, 60, 75, 90, MAX_STAT];
const GAIN_LEVELS = [DEFAULT_STAT, 40, 60, 80, 95];

const PLACES: Record<Station, string> = {
  bench: `Ballpark ${FACILITY_NAMES.weightRoom.toLowerCase()} (free), or the city ${STORE_KIND_NAMES.gym.toLowerCase()} (${formatMoney(TRAINING_SESSION_FEES.gym)} a session)`,
  treadmill: `Ballpark ${FACILITY_NAMES.weightRoom.toLowerCase()} (free), or the city ${STORE_KIND_NAMES.gym.toLowerCase()} (${formatMoney(TRAINING_SESSION_FEES.gym)} a session)`,
  cage: `Ballpark ${FACILITY_NAMES.battingCages.toLowerCase()} (free), or the city ${STORE_KIND_NAMES.cages.toLowerCase()} (${formatMoney(TRAINING_SESSION_FEES.cages)} a session)`,
  mound: `Ballpark ${FACILITY_NAMES.bullpen.toLowerCase()} (free)`,
};

const GAMES: Record<Station, string> = {
  bench: 'Click (or tap Swing) when the needle is in the green band to press the bar, rep after rep, as the band narrows.',
  treadmill: 'Click or tap to stride and keep the marker in the green band as the belt speeds up.',
  cage: 'The bat starts off to one side: move it onto the ball and click as the closing ring meets it.',
  mound: 'Pitch to the glove spot the catcher calls, with pitching practice\'s controls: aim, hold, steer back and let go near full power.',
};

export function statsArticle({ controls, touch, mode }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const rules = gameModeRules(mode);
  return {
    id: 'stats',
    title: 'Player stats and training',
    group: 'Player',
    summary: 'Strength, Contact, Speed and Control: what they do and how to train them, and the Thieving skill.',
    keywords: ['thieving', 'stats', 'strength', 'contact', 'speed', 'control', 'training', 'train', 'gym', 'bench press', 'treadmill', 'batting cages', 'bullpen', 'level up'],
    sections: [
      {
        title: 'The stats',
        blocks: [
          text(`Every player has four stats from ${MIN_STAT} to ${MAX_STAT}, starting at ${DEFAULT_STAT}, where the game plays as it was tuned. They climb slowly at first and steeply toward the top, where it gets a bit ridiculous. The pause menu's Stats tab shows yours and what they mean right now.`),
          table(
            ['Stat', 'What it does'],
            STATS.map((stat) => [STAT_NAMES[stat], STAT_BLURBS[stat]]),
          ),
          table(
            ['Stat', ...SHOWN_VALUES.map((value) => `At ${value}`)],
            STATS.map((stat) => [STAT_NAMES[stat], ...SHOWN_VALUES.map((value) => statNote(stat, value))]),
          ),
        ],
      },
      {
        title: 'Thieving',
        blocks: [
          text(`Thieving is a separate skill, from level ${MIN_THIEVING_LEVEL} to ${MAX_THIEVING_LEVEL}, earned by crime rather than training: fencing stolen goods and cars, and losing the police. It sets how long the police take to respond, at once at level ${MIN_THIEVING_LEVEL} and ${policeResponseSeconds(MAX_THIEVING_LEVEL)} s at level ${MAX_THIEVING_LEVEL}, and how long you must stay out of sight to lose them, ${loseAfterSeconds(MIN_THIEVING_LEVEL)} s down to ${loseAfterSeconds(MAX_THIEVING_LEVEL)} s. The Stats tab shows it with the progress to the next level; see Crime and the police for the full table.${rules.canEditStats ? ' The Sandbox tab can set it too.' : ''}`),
        ],
      },
      {
        title: 'Where to train',
        blocks: [
          text(`Walk up to a station and press ${use} to sit down. Each set is a short mini game played with the swing button; how well you do sets how much the stat grows. Press ${use}, or walk away, to step off. A session at a city station is paid once when you sit down, for as many sets as you like.`),
          table(
            ['Station', 'Trains', 'Where'],
            STATIONS.map((station) => [STATION_NAMES[station], STAT_NAMES[STATION_STAT[station]], PLACES[station]]),
          ),
          list(...STATIONS.map((station) => `${STATION_NAMES[station]}: ${GAMES[station]}`)),
          text(rules.canEditStats ? `In ${rules.name} you can also set every stat straight from the Sandbox tab.` : `In ${rules.name} training is the only way to raise a stat.`),
        ],
      },
      {
        title: 'How difficulty scales',
        blocks: [
          text('Every mini game gets harder as the stat it trains rises: tighter bands, faster needles and belts, quicker pitches and a smaller glove. The middle levels already feel it and the last few take real skill. The training screen shows the level.'),
          table(
            ['Stat level', 'Set difficulty'],
            DIFFICULTY_LEVELS.map((level) => [level, difficultyLabel(level).replace(/^Level \d+: /, '')]),
          ),
        ],
      },
      {
        title: 'Gains',
        blocks: [
          text(`A set gains less the higher the stat already is, so the top takes many sets. A set that went at least half well always adds a little while there is room. You also tire: each set in the last while shrinks the next one's gain, and the tiredness from one set wears off over ${RECOVER_SECONDS} s of play.`),
          table(
            ['Stat level', 'Perfect set, rested', 'After 1 recent set', 'After 3 recent sets'],
            GAIN_LEVELS.map((level) => [level, `+${setGain(level, 1, 0).toFixed(2)}`, `+${setGain(level, 1, 1).toFixed(2)}`, `+${setGain(level, 1, 3).toFixed(2)}`]),
          ),
        ],
      },
    ],
    related: ['pitching', 'batting', 'management', 'game-modes', 'crime'],
  };
}
