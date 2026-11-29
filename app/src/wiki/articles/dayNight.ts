import { FACILITY_NAMES, GAME_MODES, gameModeRules } from '@owbs/shared';
import { DAYBREAK, MAX_TIME_SCALE, MIN_TIME_SCALE, NIGHTFALL, REAL_SECONDS_PER_DAY, START_TIME, SUNRISE, SUNSET } from '../../game/time/GameClock.js';
import { formatTime } from '../../game/time/formatTime.js';
import { list, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function dayNightArticle({ controls, touch, mode }: WikiContext): WikiArticle {
  const realMinutes = REAL_SECONDS_PER_DAY / 60;
  const rules = gameModeRules(mode);
  const stoppable = GAME_MODES.filter((option) => gameModeRules(option).canStopClock).map((option) => gameModeRules(option).name);
  return {
    id: 'day-night',
    title: 'Day, night and the time accelerator',
    group: 'City',
    summary: 'The game clock, sunrise and sunset, the Day or Night toggle and speeding time up.',
    keywords: ['day', 'night', 'time', 'clock', 'sunrise', 'sunset', 'moon', 'dark', 'lights', 'headlights', 'indoors', 'accelerator', 'speed up time', 'fast forward'],
    sections: [
      {
        title: 'The game clock',
        blocks: [
          text(`A game day lasts ${realMinutes} real minutes, so a game hour is ${realMinutes / 24 === 1 ? 'one real minute' : `${realMinutes / 24} real minutes`}. A new game starts at ${formatTime(START_TIME)}. The clock chip in the top bar shows the time with a sun or a moon. The clock only runs while you play, not while the game is paused or closed, and it is saved with your game.`),
          list(
            `The sun rises in the east at ${formatTime(SUNRISE)} and sets in the west at ${formatTime(SUNSET)}, with a glow round it at either end of the day.`,
            'By night the moon lights the city, and windows, street lamps and vehicle head and tail lights come on as it gets dark.',
            'Inside a building (a store, a home, the mechanic, the dealership, the gym, the hall of fame, the weight room or the executive offices) the room has its own light, so you, the walls and everything inside stay lit at night as well as they are by day.',
            `Your own vehicle's headlights come on when you get in after dark${touch ? '; the Lights button' : ` and ${keyFor(controls, 'headlights')}`} switches them. See Driving.`,
            `The ballpark's ${FACILITY_NAMES.lights.toLowerCase()} have their own switch; ${FACILITY_NAMES.autoLights} turns them on at dusk and off at dawn.`,
          ),
        ],
      },
      {
        title: 'Day or night',
        blocks: [
          text(`${touch ? 'The Day or Night chip' : `${keyFor(controls, 'night')} or the Day or Night chip`} jumps the clock forward to ${formatTime(DAYBREAK)} or to ${formatTime(NIGHTFALL)}, into the next day if needed. The clock carries on from there.`),
        ],
      },
      {
        title: 'Stopping and speeding up time',
        blocks: [
          text(`Only ${stoppable.join(' and ')} games have these, on the pause menu's Sandbox tab. ${rules.canStopClock ? `This ${rules.name} game has them.` : `In this ${rules.name} game the cycle always runs at normal speed.`}`),
          list(
            'The Automatic day and night switch stops the clock where it is, or starts it again. With it off, the Day or Night toggle still jumps the time, which then stays put.',
            `The Time accelerator runs the clock from ${MIN_TIME_SCALE}x up to ${MAX_TIME_SCALE}x. It speeds up the time of day and the stores you own, which sell that many times as fast; driving, physics and practice time carry on at normal speed. With day and night switched off the clock stands still and so do the stores. The speed shows on the clock chip and goes back to ${MIN_TIME_SCALE}x when the game is loaded again.`,
          ),
        ],
      },
    ],
    related: ['game-modes', 'management', 'city', 'homes', 'driving'],
  };
}
