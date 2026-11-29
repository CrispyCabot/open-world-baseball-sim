import {
  GAME_ATTENDANCE,
  GAME_SLOTS,
  MAX_LEVEL,
  SCHEDULE,
  SCOUTING,
  SCOUT_PAY,
  SCOUT_ROUNDING,
  SEASON_HOURS,
  SEASON_INNINGS,
  SEASON_LAST_INNING,
  formatMoney,
} from '@owbs/shared';
import { formatTime } from '../../game/time/formatTime.js';
import { list, table, text } from '../blocks.js';
import { keyFor, percent } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

function hours(list: readonly number[]): string {
  return list.map((hour) => formatTime(hour * 3600)).join(', ');
}

export function scoutsArticle({ controls, touch }: WikiContext): WikiArticle {
  const night = touch ? 'The Day and Night chip' : `The Day and Night chip (${keyFor(controls, 'night')})`;
  const [cold, hot] = SCOUTING.formPay;
  const [lowChance, highChance] = SCOUTING.chance;
  const [coldChance, hotChance] = SCOUTING.formChance;
  return {
    id: 'scouts',
    title: 'Scouts and your schedule',
    group: 'Ballpark',
    summary: 'Scouts who watch you practise and pay you to play a game for their team, and the schedule every booked game goes on.',
    keywords: ['scout', 'scouts', 'scouted game', 'offer', 'schedule', 'booked', 'calendar', 'pay', 'paid', 'money', 'honest', 'missed', 'forfeit', 'game time', 'reminder'],
    sections: [
      {
        title: 'Scouts',
        blocks: [
          text(
            'Scouts watch every practice and training session: batting, ground ball, fly ball and pitching practice at the ballpark, and the weight room bench and treadmill, the batting cages and the bullpen mound, at the ballpark or in town. You do not need to own the ballpark or a team.',
          ),
          list(
            `Every rep is scored from 0 to 1: a home run 1, a line drive 0.8, a fly 0.5, a grounder 0.4 and a foul nothing; an out in the field 1 and a runner safe 0.3; a strikeout 1 and an out 0.8 on the mound. A training set counts as its set score, ${SCOUTING.setWeight} times over.`,
            `Each rep moves your form ${percent(SCOUTING.formWeight)} of the way toward its score. Form starts at 0.5.`,
            `A rep scoring ${SCOUTING.goodRep} or more may bring a scout over: ${percent(lowChance)} a rep at level 1 up to ${percent(highChance)} at level ${MAX_LEVEL}, times ${coldChance} at the coldest form up to ${hotChance} at the hottest.`,
            `Your level for scouts is the average of your four stats: level 1 at the starting 20, level ${MAX_LEVEL} at 100.`,
            `After an offer, taken or not, no scout comes for ${SCOUTING.cooldownHours} game hours, and none comes while a scouted game is still on your schedule.`,
          ),
          text(
            'The scout walks up to you and makes an offer: their team, its league and level, the opponent, the start time, the position they want you at and the pay. You can play another position and switch on Play entire game before you answer. Accept puts the game on your schedule; Decline, or Escape, turns it down.',
          ),
        ],
      },
      {
        title: 'Pay',
        blocks: [
          text(
            `The pay is set by your level and your form: the table's figure at steady form, times ${cold} at the coldest form up to ${hot} at the hottest, then up to ${percent(SCOUTING.spread)} either way, rounded to ${formatMoney(SCOUT_ROUNDING)}. You are paid when the game is played to the end, win, lose or tie. Leave it early (Leave the scouted game on the board) or miss it, and you get nothing.`,
          ),
          table(
            ['Level', 'Steady form', 'Coldest', 'Hottest'],
            SCOUT_PAY.map((pay, index) => [index + 1, formatMoney(pay), formatMoney(pay * cold), formatMoney(pay * hot)]),
          ),
          text('A scouted game lasts a few real minutes, more with Play entire game on or at pitcher, so a run of scouted games is among the best honest money in the game, and it grows as you train your stats.'),
        ],
      },
      {
        title: 'The game',
        blocks: [
          list(
            `It is played at the ballpark like a season game: ${SEASON_INNINGS} innings with extra innings up to the ${SEASON_LAST_INNING}th, the scoreboard, a bot catcher and the scout's team round you as the home side.`,
            `The scout's team brings its own fans: ${percent(GAME_ATTENDANCE.scouted[1])} of the seats whatever your own team's momentum. At a ballpark you own in the Major or Space Leagues they buy from your concession stands as at a season game.`,
            'It does not count for your own team: its momentum and season are left alone.',
            'Practice time is not needed or used, even at a ballpark you do not own.',
            'A game in progress is not saved. Loading a save gives a game that was due a full window from the load to be played.',
          ),
        ],
      },
      {
        title: 'Your schedule',
        blocks: [
          text(
            'The Schedule tab of the pause menu lists every booked game, soonest first: the day and time, the kind, who plays and what it pays or is worth. Most of the time it is empty. A scout books one game; a season at your own ballpark books your next game, at most one a day, as soon as the one before it is played.',
          ),
          list(
            `Games start at ${hours(GAME_SLOTS.day)}, and once the ballpark has its lights also at ${hours(GAME_SLOTS.night)}. Booked games keep ${SCHEDULE.gap} game hours apart, about as long as a game runs, so a late offer is often for tomorrow.`,
            `A scout's game is at least ${SCHEDULE.scoutLead} game hours away, picked from the first two free starts. Your next season game goes on the day after the last one, or the day after that on about one gap in ${Math.round(1 / SCHEDULE.restChance)}, at ${formatTime(SEASON_HOURS.day * 3600)}, or ${formatTime(SEASON_HOURS.night * 3600)} under lights (see Seasons and championships). A scout's game can take any other free start, on the same day too.`,
            `The HUD shows Game at its time ${SCHEDULE.remind} game hours before it starts, then Game on now once it opens.`,
            'Once a game is open, walk onto the field. A scouted game starts at once at the position you picked. A season game brings up the Team screen to play it or simulate it; Play starts it as you close the screen. The Team screen and the board cannot play or simulate a season game before its start time.',
            `A game not started ${SCHEDULE.window} game hours after its start, or after the game before it ended if that was later, is missed. A missed scouted game pays nothing. A missed season game is simulated, so its momentum and the championship still count, and it pays the simulated share of its prize (see Seasons and championships).`,
            `A game hour is a real minute at 1x. ${night} and sleeping jump the clock, and any game the jump passes is missed.`,
          ),
        ],
      },
    ],
    related: ['seasons', 'practice-game', 'stats', 'money', 'day-night'],
  };
}
