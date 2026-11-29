import { BALLPARK_PRICE, GAME_ATTENDANCE, DEFAULT_DIFFICULTY, MAX_DIFFICULTY, MIN_DIFFICULTY, PRACTICE_MINUTES, PRACTICE_PRICE, formatMoney } from '@owbs/shared';
import { list, table, text } from '../blocks.js';
import { keyFor, percent } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function ballparkArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  return {
    id: 'ballpark',
    title: 'The ballpark',
    group: 'Ballpark',
    summary: 'The field, the board, practice time, difficulty and buying the park.',
    keywords: ['ballpark', 'field', 'board', 'fans', 'crowd', 'practice time', 'buy ballpark', 'difficulty', 'bat', 'rack', 'throw mode', 'manual', 'automatic'],
    sections: [
      {
        title: 'The field',
        blocks: [
          text('The ballpark is south of the park, right by where you start. It begins as a simple sandlot with a fence, a backstop, a bat rack and the board, and can be grown into a stadium once you own it.'),
          text(`The bat lives on the rack by home plate. Press ${use} by the rack to pick it up, ${use} anywhere to set it down, and ${use} at the rack to put it back. Carry it into the right-handed batter's box to take your stance for batting practice.`),
        ],
      },
      {
        title: 'The board',
        blocks: [
          text(`Walk up to the board beside the field and press ${use} to open it (${use} or Esc closes it). Pick an option with its number key${touch ? ' or by tapping it' : ''}.`),
          table(
            ['Key', 'Option'],
            [
              ['1', `Purchase practice time, until you own the ballpark`],
              ['2', 'Batting practice'],
              ['3', 'Ground ball practice'],
              ['4', 'Fly ball practice'],
              ['5', 'Pitching practice'],
              ['6', 'Difficulty'],
              ['7', `Buy the ballpark, until you own it; then play your team's next season game`],
              ['8', 'Play a practice game, or end the game in progress (a season game is simulated to the end)'],
              ['9', 'Ballpark Management, once you own it'],
            ],
          ),
          text('Starting a practice stops any other one; picking the running one again stops it.'),
        ],
      },
      {
        title: 'Fans',
        blocks: [
          text(
            `Whenever a game is on, fans fill the stands, as many as your team's momentum draws: from ${percent(GAME_ATTENDANCE.season[0])} of the seats for a struggling team's season game to ${percent(GAME_ATTENDANCE.season[2])} for a hot one, more again for the playoff, ${percent(GAME_ATTENDANCE.scouted[1])} for a scouted game, and ${percent(GAME_ATTENDANCE.practice[0])} to ${percent(GAME_ATTENDANCE.practice[2])} for a practice game. More fans come as the park grows its stands. A sandlot with no seats gets a few fans standing behind the backstop. They bob in their seats and cheer on every hit and run, and in the Major and Space Leagues the crowd at a season, playoff or scouted game buys from the concession stands.`,
          ),
        ],
      },
      {
        title: 'Practice time',
        blocks: [
          text(`Until you own the ballpark, practice runs on one clock shared by every practice and the practice game: ${formatMoney(PRACTICE_PRICE)} buys ${PRACTICE_MINUTES} more minutes, and purchases stack. The clock shows in the top bar while you practice and only runs while a practice is on.`),
          text(`Buying the ballpark for ${formatMoney(BALLPARK_PRICE)} makes every practice free from then on, comes with a team of your own and opens Ballpark Management.`),
        ],
      },
      {
        title: 'Difficulty and throwing',
        blocks: [
          text(`The board's Difficulty screen sets each practice on its own, from ${MIN_DIFFICULTY} to ${MAX_DIFFICULTY} (every game starts at ${DEFAULT_DIFFICULTY}): 1 to 4 pick batting, ground balls, fly balls or pitching, then 5 to 8 change it by -10, -1, +1 or +10. 9 switches throwing between Manual and Automatic, and 0 goes back. Each practice's article says what its difficulty changes.`),
          list(
            'Manual throwing: the throw goes exactly where you aim, elevation included, at the power you time with a held click (or Throw).',
            'Automatic throwing: click the fielder under your sight, or tap one, and the throw goes to them accurately.',
          ),
        ],
      },
    ],
    related: ['seasons', 'management', 'team', 'concessions', 'batting', 'fielding', 'pitching', 'practice-game'],
  };
}
