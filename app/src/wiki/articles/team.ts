import {
  FACILITY_MIN_TIER,
  MAX_LEVEL,
  MIN_LEVEL,
  RATING_BLURBS,
  RATING_NAMES,
  RATING_SPREAD,
  RECRUIT_PRICES,
  TEAM_RATINGS,
  TIER_NAMES,
  TRAINING_PRICES,
  formatMoney,
  levelRating,
} from '@owbs/shared';
import { PLAYER_TEAM_NAME } from '../../game/team/names.js';
import { list, table, text } from '../blocks.js';
import { keyFor } from '../format.js';
import type { WikiArticle } from '../WikiArticle.js';
import type { WikiContext } from '../WikiContext.js';

export function teamArticle({ controls, touch }: WikiContext): WikiArticle {
  const use = touch ? 'Use' : keyFor(controls, 'use');
  const levels = Array.from({ length: MAX_LEVEL - MIN_LEVEL + 1 }, (_, index) => MIN_LEVEL + index);
  return {
    id: 'team',
    title: 'Your team',
    group: 'Ballpark',
    summary: 'The team that comes with the ballpark: its players, their ratings, recruiting and training.',
    keywords: ['team', 'roster', 'players', 'recruit', 'sign', 'train', 'training', 'level', 'ratings', 'batting', 'fielding', 'arm', 'speed', 'pitching', 'executive offices', PLAYER_TEAM_NAME.toLowerCase()],
    sections: [
      {
        title: 'Getting a team',
        blocks: [
          text(`Buying the ballpark buys its team too: the ${PLAYER_TEAM_NAME}, nine players at level ${MIN_LEVEL}, one at each position, each with a random name and ratings. Older saves that already own the ballpark get the same starter team when loaded.`),
          text(`Run the team from the Team tab of Ballpark Management (option 9 on the board). Once the Executive Offices are built (${TIER_NAMES[FACILITY_MIN_TIER.executiveOffices]} or higher), the desk in the office room opens the same tab: stand by it and press ${use}.`),
        ],
      },
      {
        title: 'Ratings',
        blocks: [
          text(`Every player has five ratings from 1 to 100. The bots play by them in every season game, simulated or live, so a better team really does throw harder, run faster and hit further.`),
          table(
            ['Rating', 'What it does'],
            TEAM_RATINGS.map((rating) => [RATING_NAMES[rating], RATING_BLURBS[rating]]),
          ),
          text(`A player's level sets their ratings: each one lands within ${RATING_SPREAD} points of the level's average when they join. The batting order is fixed by position, so every player bats.`),
        ],
      },
      {
        title: 'Recruiting and training',
        blocks: [
          list(
            'Recruit signs a new player at a position, at any level from the current player\'s up to the top. The new player takes that position and the old one leaves the team.',
            'Train raises one player a level: every rating goes up by the gap between the two levels\' averages, up to 100.',
            'A game already being played or simulated keeps the team it started with; changes count from the next game.',
          ),
          table(
            ['Level', 'Average rating', 'Recruit', 'Train to the next level'],
            levels.map((level) => {
              const train = TRAINING_PRICES[level - 1];
              return [level, levelRating(level), formatMoney(RECRUIT_PRICES[level - 1] ?? 0), train === undefined ? 'Top level' : formatMoney(train)];
            }),
          ),
        ],
      },
      {
        title: 'You on the team',
        blocks: [
          text('In a season game you play one position yourself, with your own stats, in place of that player. Your own Strength, Contact, Speed and Control count there exactly as in practice, so training yourself at the ballpark matters as much as training the team.'),
        ],
      },
    ],
    related: ['seasons', 'management', 'practice-game', 'stats'],
  };
}
