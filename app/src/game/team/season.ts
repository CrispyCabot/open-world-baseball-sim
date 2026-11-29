import { OPPONENT_LEVELS, SEASON_MEETINGS, SEASON_TEAMS, type GameResult, type Roster, type Season, type SeasonGame, type StadiumTier } from '@owbs/shared';
import { botRoster } from './roster.js';
import type { StandingRow } from './StandingRow.js';

/** Your team is index 0 and every game is at your ballpark, so your team always bats last. */
export const MY_TEAM = 0;

/** Each round pairs all four teams; your game comes first in every round. */
const ROUNDS: readonly (readonly [number, number])[][] = [
  [
    [1, 0],
    [3, 2],
  ],
  [
    [2, 0],
    [1, 3],
  ],
  [
    [3, 0],
    [2, 1],
  ],
];

function shuffled(count: number): number[] {
  const order = Array.from({ length: count }, (_, n) => n);
  for (let n = order.length - 1; n > 0; n--) {
    const m = Math.floor(Math.random() * (n + 1));
    [order[n], order[m]] = [order[m] ?? 0, order[n] ?? 0];
  }
  return order;
}

/** A new season at a tier: three bot teams at the tier's levels and a double round robin, each pairing once each way round. */
export function newSeason(tier: StadiumTier, mine: Roster): Season {
  const taken = new Set<string>([mine.name]);
  const opponents = OPPONENT_LEVELS[tier].map((level) => botRoster(tier, level, taken));
  const games: SeasonGame[] = [];
  for (let meeting = 0; meeting < SEASON_MEETINGS; meeting++) {
    for (const round of ROUNDS) {
      for (const [away, home] of round) {
        const swap = meeting % 2 === 1 && home !== MY_TEAM;
        games.push({ away: swap ? home : away, home: swap ? away : home, result: null });
      }
    }
  }
  return { tier, opponents, games, playoff: null, coin: shuffled(SEASON_TEAMS), champion: null };
}

export function teamName(season: Season, mine: Roster, team: number): string {
  return team === MY_TEAM ? mine.name : (season.opponents[team - 1]?.name ?? 'Bots');
}

export function rosterOf(season: Season, mine: Roster, team: number): Roster {
  return team === MY_TEAM ? mine : (season.opponents[team - 1] ?? mine);
}

/** Every team's record from the games played so far. */
export function records(season: Season, mine: Roster): StandingRow[] {
  const rows: StandingRow[] = Array.from({ length: SEASON_TEAMS }, (_, team) => ({ team, name: teamName(season, mine, team), wins: 0, losses: 0, ties: 0, runsFor: 0, runsAgainst: 0 }));
  for (const game of season.games) {
    const { result } = game;
    if (!result) continue;
    const away = rows[game.away];
    const home = rows[game.home];
    if (!away || !home) continue;
    away.runsFor += result.away;
    away.runsAgainst += result.home;
    home.runsFor += result.home;
    home.runsAgainst += result.away;
    if (result.away === result.home) {
      away.ties++;
      home.ties++;
    } else if (result.away > result.home) {
      away.wins++;
      home.losses++;
    } else {
      home.wins++;
      away.losses++;
    }
  }
  return rows;
}

function winShare(row: StandingRow): number {
  const played = row.wins + row.losses + row.ties;
  return played === 0 ? 0 : (row.wins + row.ties / 2) / played;
}

/** Best record first; a tie on record goes to run differential, then to the coin flipped when the season began. */
export function standings(season: Season, mine: Roster): StandingRow[] {
  const flip = (team: number) => season.coin.indexOf(team);
  return records(season, mine).sort(
    (a, b) => winShare(b) - winShare(a) || b.runsFor - b.runsAgainst - (a.runsFor - a.runsAgainst) || flip(a.team) - flip(b.team),
  );
}

/** Whether a tie on record between the top two or second and third went to run differential or the coin. */
export function tiebreak(season: Season, mine: Roster): 'runs' | 'coin' | null {
  const [, second, third] = standings(season, mine);
  if (!second || !third || winShare(second) !== winShare(third)) return null;
  return second.runsFor - second.runsAgainst !== third.runsFor - third.runsAgainst ? 'runs' : 'coin';
}

export function regularSeasonOver(season: Season): boolean {
  return season.games.every((game) => game.result !== null);
}

/** Your next game, by its index in the schedule, 'playoff', or null once you have none left. */
export function nextGame(season: Season): number | 'playoff' | null {
  const index = season.games.findIndex((game) => game.result === null && (game.away === MY_TEAM || game.home === MY_TEAM));
  if (index >= 0) return index;
  const { playoff } = season;
  if (playoff && !playoff.result && (playoff.away === MY_TEAM || playoff.home === MY_TEAM)) return 'playoff';
  return null;
}

/** The two best records meet in the playoff, at your ballpark: your team bats last whenever it is in it. */
export function seedPlayoff(season: Season, mine: Roster): SeasonGame | null {
  if (!regularSeasonOver(season) || season.playoff) return season.playoff;
  const [first, second] = standings(season, mine);
  if (!first || !second) return null;
  const home = second.team === MY_TEAM ? MY_TEAM : first.team;
  const away = home === first.team ? second.team : first.team;
  season.playoff = { away, home, result: null };
  return season.playoff;
}

/** The playoff's winner; a playoff still tied after the last extra inning goes to the coin. */
export function playoffWinner(season: Season, result: GameResult, game: SeasonGame): number {
  if (result.home !== result.away) return result.home > result.away ? game.home : game.away;
  return season.coin.indexOf(game.home) < season.coin.indexOf(game.away) ? game.home : game.away;
}
