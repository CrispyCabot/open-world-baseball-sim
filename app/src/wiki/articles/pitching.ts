import { DEFAULT_DIFFICULTY, DEFAULT_STAT, FACILITY_MIN_TIER, MAX_DIFFICULTY, MIN_DIFFICULTY, STAT_NAMES, TIER_NAMES } from '@owbs/shared';
import { ARM, PITCHING_TUNING, PITCH_MENU, tune } from '../../game/ballpark/pitching/tuning.js';
import { list, table, text } from '../blocks.js';
import { keyFor, mph } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

const LEVELS = [MIN_DIFFICULTY, DEFAULT_DIFFICULTY, 50, 75, MAX_DIFFICULTY];

export function pitchingArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const press = touch ? 'Hold Pitch' : 'Hold left click';
  return {
    id: 'pitching',
    title: 'Pitching practice and the bullpen',
    group: 'Ballpark',
    summary: 'Pitching to a bot batter from the mound, and training Control in the bullpen.',
    keywords: ['pitching', 'pitch', 'mound', 'strikeout', 'walk', 'fastball', 'sinker', 'curveball', 'slider', 'changeup', 'bullpen', 'control', 'catcher'],
    sections: [
      {
        title: 'On the mound',
        blocks: [
          text('Pitching practice (5) puts you on the mound against a bot batter, with a catcher behind the plate and three batters taking turns. A small scoreboard keeps the count, outs, innings, strikeouts, walks, hits, home runs and your pitch count, and every pitch and batted ball is called.'),
          table(
            ['Key', 'Pitch'],
            PITCH_MENU.map((pitch) => [touch ? `${pitch.short} (picker)` : String(pitch.key), pitch.label]),
          ),
          list(
            `${touch ? 'Drag' : 'Move the mouse'} to aim inside the zone.`,
            `${press} to start the delivery. Pressing knocks the aim off your spot in a random direction, so steer it back while the power meter builds.`,
            'Power rises to full and then falls back, so let go near the top; hold too long and the pitch goes by itself at whatever the meter shows.',
            'More power means a faster pitch with more spin, and a little more scatter round your aim.',
            `Once a pitch is on its way, ${use} skips straight to its result and the next pitch. Walk off the mound to put it on hold and ${use} to resume.`,
          ),
          text(`A full-power fastball is ${mph(ARM.fastest)} at ${STAT_NAMES.strength} ${DEFAULT_STAT}; ${STAT_NAMES.strength} makes every pitch faster and ${STAT_NAMES.control} shrinks how far the aim is knocked off and how much the pitch strays.`),
        ],
      },
      {
        title: 'Difficulty',
        blocks: [
          text('Harder pitching knocks your aim further off, fills the meter faster, leaves less time before the pitch goes by itself, and faces a patient batter who reads your pitches and squares them up. Easier pitching faces a free swinger with a slow bat.'),
          table(
            ['Difficulty', 'Aim knocked off', 'Meter to full', 'Time past the peak'],
            LEVELS.map((level) => [level, `${Math.round(tune(PITCHING_TUNING.offset, level) * 100)} cm`, `${tune(PITCHING_TUNING.charge, level).toFixed(2)} s`, `${tune(PITCHING_TUNING.hold, level).toFixed(2)} s`]),
          ),
        ],
      },
      {
        title: 'The bullpen',
        blocks: [
          text(`The bullpen is a ballpark facility (${TIER_NAMES[FACILITY_MIN_TIER.bullpen]} and up) past the outfield fence, with a regulation mound and a bot catcher. Step onto its mound and press ${use} to train ${STAT_NAMES.control}: a set of pitches to a glove spot the catcher calls, with the same controls as pitching practice. See Player stats and training.`),
        ],
      },
    ],
    related: ['ballpark', 'stats', 'practice-game', 'management'],
  };
}
