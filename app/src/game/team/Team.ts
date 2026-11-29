import {
  CHAMPIONSHIP_PRIZES,
  MAX_LEVEL,
  MOMENTUM,
  ROSTER_POSITIONS,
  SEASON_INNINGS,
  SEASON_LAST_INNING,
  SEASON_WIN_PRIZES,
  SIMULATED_PRIZE_SHARE,
  STADIUM_TIERS,
  TIER_NAMES,
  clampMomentum,
  formatMoney,
  momentumName,
  momentumValue,
  seasonPrize,
  recruitPrice,
  tierIndex,
  trainingPrice,
  type GameResult,
  type Roster,
  type Season,
  type SeasonGame,
  type SeasonSlot,
  type StadiumTier,
  type TeamMomentum,
  type TeamState,
} from '@owbs/shared';
import type { Economy } from '../Economy.js';
import type { GamePosition } from '../practiceGame/GamePosition.js';
import { GameScore } from '../practiceGame/GameScore.js';
import { simulateGame } from '../practiceGame/GameSim.js';
import { POSITION_NAMES, SHORT_NAMES } from '../practiceGame/lineup.js';
import type { SeasonGameSetup } from '../practiceGame/SeasonGameSetup.js';
import type { Schedule } from '../schedule/Schedule.js';
import type { SeasonLabel } from '../schedule/SeasonLabel.js';
import { toLineup } from './lineup.js';
import type { NextGameView } from './NextGameView.js';
import { makePlayer, starterRoster, trained } from './roster.js';
import type { RosterRow } from './RosterRow.js';
import type { ScheduleRow } from './ScheduleRow.js';
import { MY_TEAM, newSeason, nextGame, playoffWinner, regularSeasonOver, rosterOf, seedPlayoff, standings, teamName, tiebreak } from './season.js';
import { SimRunner } from './SimRunner.js';
import type { TeamAction } from './TeamAction.js';
import type { TeamView } from './TeamView.js';

type GameKey = number | 'playoff';

function mine(game: SeasonGame): boolean {
  return game.away === MY_TEAM || game.home === MY_TEAM;
}

function averageLevel(roster: Roster): number {
  return Math.round((roster.players.reduce((sum, player) => sum + player.level, 0) / roster.players.length) * 10) / 10;
}

function inningsNote(result: GameResult): string {
  return result.innings > SEASON_INNINGS ? ` in ${result.innings}` : '';
}

/**
 * The team that came with the ballpark: its roster, recruiting and training, and its seasons. Your games are played
 * at the ballpark or simulated; the bot teams' games are simulated in the background as your season moves on.
 */
export class Team {
  /** Whether the next season game is played every pitch or only the plays the player is in. */
  entire = false;
  private roster: Roster | null = null;
  private season: Season | null = null;
  private readonly championships = new Set<StadiumTier>();
  private seasons = 0;
  private momentumState: TeamMomentum = { form: 0, glow: 0 };
  private readonly runner = new SimRunner();
  private readonly running = new Set<GameKey>();
  /** Your game being simulated, for the progress line. */
  private simulated: GameScore | null = null;
  private live: GameKey | null = null;
  private queuedAt: GamePosition | null = null;
  private office = false;

  constructor(
    private readonly economy: Economy,
    /** The ballpark's tier, which a new season is played at. */
    private readonly tier: () => StadiumTier,
    private readonly announce: (text: string) => void,
    /** Books each of your games for a time; a game can be played or simulated only once it is due. */
    private readonly schedule: Schedule,
  ) {}

  get owned(): boolean {
    return this.roster !== null;
  }

  /** The team comes with the ballpark, so a save that owns one but has no team gets a starter team. */
  ensure(ownsBallpark: boolean) {
    if (ownsBallpark && !this.roster) this.roster = starterRoster();
  }

  state(): TeamState | null {
    if (!this.roster) return null;
    return { roster: this.roster, season: this.season, championships: [...this.championships], seasons: this.seasons, momentum: { ...this.momentumState } };
  }

  restore(saved: TeamState | undefined, ownsBallpark: boolean) {
    if (saved) {
      this.roster = saved.roster;
      this.season = saved.season;
      for (const tier of saved.championships) this.championships.add(tier);
      this.seasons = saved.seasons;
      this.momentumState = { ...saved.momentum };
    }
    this.ensure(ownsBallpark);
  }

  hasChampionship(tier: StadiumTier): boolean {
    return this.championships.has(tier);
  }

  /** How hot the team is, -100 to 100, which fills the stands and sets what fans spend at the concession stands. */
  get momentum(): number {
    return momentumValue(this.momentumState);
  }

  /** Sets the momentum outright, as Sandbox does; any championship glow goes into it. */
  setMomentum(value: number): string {
    if (!this.roster) return 'Buy the ballpark first: the team comes with it';
    this.momentumState = { form: clampMomentum(Math.round(value)), glow: 0 };
    return `Momentum set to ${this.momentum}: ${momentumName(this.momentum).toLowerCase()}`;
  }

  private addForm(amount: number) {
    this.momentumState.form = clampMomentum(this.momentumState.form + amount);
  }

  private afterGame(outcome: -1 | 0 | 1) {
    this.momentumState.form = clampMomentum(this.momentumState.form * MOMENTUM.keep + outcome * MOMENTUM.swing);
  }

  /** Opens the Team screen; from the offices, Play waits for the player to walk into the ballpark. */
  open(office: boolean) {
    this.office = office;
  }

  /** Runs the background simulations within the frame's budget, schedules the bot teams' games and books your next one. */
  update(budgetMs: number) {
    this.scheduleBots();
    this.book();
    this.runner.work(budgetMs);
  }

  /** Drops booked games of an old season or already played, and books your next game on a later day than the last. */
  private book() {
    const { season, seasons } = this;
    this.schedule.removeWhere((game) => game.kind === 'season' && (game.season !== seasons || !season || !!this.gameOf(game.key)?.result));
    const key = this.nextKey;
    if (!season || key === null || this.simulated || this.running.has(key) || this.schedule.seasonSlot(seasons, key)) return;
    const first = key !== 'playoff' && season.games.every((game) => !mine(game) || !game.result);
    this.schedule.book({ kind: 'season', start: this.schedule.seasonStart(seasons, key, first), key, season: seasons });
  }

  /** Your next game's booking, or null while none is booked. */
  get bookedSlot(): SeasonSlot | null {
    const key = this.nextKey;
    return key === null ? null : this.schedule.seasonSlot(this.seasons, key);
  }

  /** True once your next game's start time has come. */
  private get due(): boolean {
    const slot = this.bookedSlot;
    return !!slot && this.schedule.isOpen(slot);
  }

  /** A booked game left unplayed past its window is simulated, so the season's rules, prizes and momentum still hold. */
  missed(slot: SeasonSlot) {
    if (slot.season !== this.seasons || slot.key !== this.nextKey) return;
    this.schedule.seasonPlayed(slot);
    if (this.busy) return;
    this.queuedAt = null;
    const next = this.nextGame();
    if (next) this.announce(`You missed ${next.title.toLowerCase()} against the ${next.opponent}: it is simulated`);
    this.simulate(slot.key);
  }

  /** How the schedule names one of your booked games: the matchup and what it is worth. */
  label(slot: SeasonSlot): SeasonLabel | null {
    const { season, roster } = this;
    const game = this.gameOf(slot.key);
    if (!season || !roster || slot.season !== this.seasons || !game) return null;
    const next = this.nextGame();
    const title = slot.key === this.nextKey && next ? next.title : slot.key === 'playoff' ? 'Playoff' : 'Season game';
    return { title, matchup: `${teamName(season, roster, game.away)} at ${teamName(season, roster, game.home)}`, stakes: this.stakes(season.tier, slot.key) };
  }

  /** What a game is worth, played to the end and simulated. */
  private stakes(tier: StadiumTier, key: GameKey): string {
    const champions = key === 'playoff' ? `, ${formatMoney(CHAMPIONSHIP_PRIZES[tier])} more as champions` : '';
    return `${formatMoney(SEASON_WIN_PRIZES[tier])} for a win${champions}; ${Math.round(SIMULATED_PRIZE_SHARE * 100)}% of that if simulated`;
  }

  private get busy(): boolean {
    return this.live !== null || this.simulated !== null;
  }

  private get nextKey(): GameKey | null {
    return this.season ? nextGame(this.season) : null;
  }

  private gameOf(key: GameKey): SeasonGame | null {
    const season = this.season;
    if (!season) return null;
    return key === 'playoff' ? season.playoff : (season.games[key] ?? null);
  }

  /** The position of a season game queued from the Team screen, which starts as the player walks into the ballpark. */
  get queued(): GamePosition | null {
    return this.queuedAt;
  }

  /** Your next game as the board names it, or null when there is none to play. */
  nextGame(): NextGameView | null {
    const { season, roster } = this;
    const key = this.nextKey;
    const game = key === null ? null : this.gameOf(key);
    if (!season || !roster || key === null || !game) return null;
    const opponent = game.home === MY_TEAM ? game.away : game.home;
    const mineGames = season.games.filter(mine);
    const title = key === 'playoff' ? 'Playoff' : `Game ${mineGames.indexOf(game) + 1} of ${mineGames.length}`;
    const slot = this.schedule.seasonSlot(this.seasons, key);
    const when = slot ? this.schedule.when(slot.start) : null;
    return {
      title,
      opponent: teamName(season, roster, opponent),
      opponentLevel: averageLevel(rosterOf(season, roster, opponent)),
      queued: this.queuedAt !== null,
      when: when ? `${when.day.toLowerCase()} at ${when.time}` : 'not booked yet',
      due: !!slot && this.schedule.isOpen(slot),
      stakes: this.stakes(season.tier, key),
    };
  }

  /** The next season game set up to play live, or null when there is none or one is already going. */
  begin(): SeasonGameSetup | null {
    const { season, roster } = this;
    const key = this.nextKey;
    const game = key === null ? null : this.gameOf(key);
    const next = this.nextGame();
    if (!season || !roster || key === null || !game || !next || this.busy || !next.due) return null;
    this.queuedAt = null;
    this.live = key;
    const lineups = [toLineup(rosterOf(season, roster, game.away)), toLineup(rosterOf(season, roster, game.home))] as const;
    let finished = false;
    return {
      lineups,
      scheduled: SEASON_INNINGS,
      lastInning: key === 'playoff' ? SEASON_LAST_INNING * 2 : SEASON_LAST_INNING,
      title: next.title,
      kind: key === 'playoff' ? 'playoff' : 'season',
      finish: (score) => {
        if (finished) return;
        finished = true;
        if (score.over) {
          this.live = null;
          this.record(key, score, true);
          return;
        }
        this.simulated = score;
        this.live = null;
        this.runner.add(simulateGame(score, lineups), () => {
          this.simulated = null;
          this.record(key, score, false);
        });
      },
    };
  }

  private simulate(key: GameKey) {
    const { season, roster } = this;
    const game = this.gameOf(key);
    if (!season || !roster || !game) return;
    const score = new GameScore(SEASON_INNINGS, key === 'playoff' ? SEASON_LAST_INNING * 2 : SEASON_LAST_INNING);
    const lineups = [toLineup(rosterOf(season, roster, game.away)), toLineup(rosterOf(season, roster, game.home))] as const;
    const yours = mine(game);
    this.running.add(key);
    if (yours) this.simulated = score;
    this.runner.add(simulateGame(score, lineups), () => {
      this.running.delete(key);
      if (yours) this.simulated = null;
      if (this.season === season) this.record(key, score, false);
    });
  }

  /** The bot teams' games up to your next one, and the playoff once it is theirs alone, run in the background. */
  private scheduleBots() {
    const { season, roster } = this;
    if (!season || !roster || season.champion !== null) return;
    const next = nextGame(season);
    const limit = typeof next === 'number' ? next : season.games.length;
    season.games.slice(0, limit).forEach((game, index) => {
      if (!game.result && !mine(game) && !this.running.has(index)) this.simulate(index);
    });
    if (!season.playoff && regularSeasonOver(season)) {
      const playoff = seedPlayoff(season, roster);
      if (playoff && mine(playoff)) this.addForm(MOMENTUM.playoffBoost);
      if (playoff) this.announce(this.playoffLine(season, roster, playoff));
    }
    const { playoff } = season;
    if (playoff && !playoff.result && !mine(playoff) && !this.running.has('playoff')) this.simulate('playoff');
  }

  private playoffLine(season: Season, roster: Roster, playoff: SeasonGame): string {
    const names = `${teamName(season, roster, playoff.away)} at ${teamName(season, roster, playoff.home)}`;
    const how = tiebreak(season, roster);
    const tie = how === 'runs' ? ', second place on run differential' : how === 'coin' ? ', second place on a coin flip' : '';
    return mine(playoff) ? `Regular season over: you are in the playoff, ${names}${tie}` : `Regular season over. Playoff: ${names}${tie}`;
  }

  private record(key: GameKey, score: GameScore, played: boolean) {
    const { season, roster } = this;
    const game = this.gameOf(key);
    if (!season || !roster || !game || game.result) return;
    if (mine(game)) {
      const booked = this.schedule.seasonSlot(this.seasons, key);
      if (booked) this.schedule.seasonPlayed(booked);
      this.schedule.removeWhere((booked) => booked.kind === 'season' && booked.key === key);
      this.schedule.settle();
    }
    const result: GameResult = { away: score.runs[0] ?? 0, home: score.runs[1] ?? 0, innings: score.inning };
    game.result = result;
    const winner = key === 'playoff' ? playoffWinner(season, result, game) : result.home > result.away ? game.home : result.away > result.home ? game.away : null;
    if (mine(game)) {
      this.afterGame(winner === MY_TEAM ? 1 : winner === null ? 0 : -1);
      const prize = winner === MY_TEAM ? seasonPrize(SEASON_WIN_PRIZES[season.tier], played) : 0;
      this.economy.money += prize;
      const opponent = teamName(season, roster, game.home === MY_TEAM ? game.away : game.home);
      const ours = game.home === MY_TEAM ? result.home : result.away;
      const theirs = game.home === MY_TEAM ? result.away : result.home;
      const verdict = winner === MY_TEAM ? 'Win' : winner === null ? 'Tie' : 'Loss';
      this.announce(`${verdict} against the ${opponent}, ${ours} to ${theirs}${inningsNote(result)}${prize > 0 ? `. ${formatMoney(prize)} prize${played ? '' : ', simulated'}` : ''}`);
    }
    if (key !== 'playoff' || winner === null) return;
    season.champion = winner;
    const name = TIER_NAMES[season.tier];
    if (winner !== MY_TEAM) {
      if (!mine(game)) this.announce(`The ${teamName(season, roster, winner)} win the ${name} championship`);
      return;
    }
    this.championships.add(season.tier);
    this.addForm(MOMENTUM.championshipBoost);
    this.momentumState.glow = Math.min(MOMENTUM.maxGlow, this.momentumState.glow + MOMENTUM.championshipGlow);
    const prize = seasonPrize(CHAMPIONSHIP_PRIZES[season.tier], played);
    this.economy.money += prize;
    this.announce(season.tier === 'spaceLeagues' ? `Space Leagues champions! The top of the game, and ${formatMoney(prize)}` : `${name} champions! ${formatMoney(prize)} prize${played ? '' : ', simulated'}`);
  }

  act(action: TeamAction): string {
    const { roster } = this;
    if (!roster) return 'Buy the ballpark first: the team comes with it';
    switch (action.kind) {
      case 'entire':
        this.entire = action.entire;
        return action.entire ? 'Every pitch of the next game is played' : 'Only the plays you are in are played';
      case 'train': {
        const index = roster.players.findIndex((player) => player.position === action.position);
        const player = roster.players[index];
        if (!player) return 'No such player';
        const price = trainingPrice(player.level);
        if (price === null) return `${player.name} is already at the top level`;
        if (!this.economy.spend(price)) return 'Not enough money';
        const next = trained(player);
        roster.players[index] = next;
        return `${next.name} trained to level ${next.level}`;
      }
      case 'recruit': {
        const index = roster.players.findIndex((player) => player.position === action.position);
        const old = roster.players[index];
        const level = Math.round(action.level);
        if (!old || level < old.level || level > MAX_LEVEL) return 'Recruit at the level of the player there or higher';
        if (!this.economy.spend(recruitPrice(level))) return 'Not enough money';
        const recruit = makePlayer(action.position, level);
        roster.players[index] = recruit;
        return `${recruit.name} signed at ${POSITION_NAMES[action.position].toLowerCase()}, level ${level}. ${old.name} leaves the team`;
      }
      case 'startSeason': {
        if (!this.canStart) return 'Finish the season first';
        this.season = newSeason(this.tier(), roster);
        this.seasons++;
        this.momentumState = { form: this.momentumState.form * MOMENTUM.seasonForm, glow: this.momentumState.glow * MOMENTUM.seasonGlow };
        return `A ${TIER_NAMES[this.tier()]} season begins: ${this.season.games.filter(mine).length} games, then a playoff for the top two`;
      }
      case 'play': {
        const next = this.nextGame();
        if (this.busy || !next) return this.busy ? 'A game is already on' : 'No game to play';
        if (!next.due) return `The game starts ${next.when}`;
        this.queuedAt = action.position;
        return this.office ? 'Walk into the ballpark and the game starts' : 'The game starts as you close this screen';
      }
      case 'simulate': {
        const key = this.nextKey;
        if (this.busy || key === null) return this.busy ? 'A game is already on' : 'No game to play';
        if (!this.due) return `The game starts ${this.nextGame()?.when ?? 'later'}`;
        this.queuedAt = null;
        this.simulate(key);
        return 'Simulating the game';
      }
    }
  }

  private get canStart(): boolean {
    return !this.season || this.season.champion !== null;
  }

  view(): TeamView | null {
    const { roster, season } = this;
    if (!roster) return null;
    const money = this.economy.money;
    const rows = ROSTER_POSITIONS.map((position): RosterRow => {
      const player = roster.players.find((candidate) => candidate.position === position) ?? makePlayer(position, 1);
      const trainPrice = trainingPrice(player.level);
      return {
        position,
        positionName: POSITION_NAMES[position],
        short: SHORT_NAMES[position],
        name: player.name,
        level: player.level,
        ratings: player.ratings,
        trainPrice,
        canTrain: trainPrice !== null && money >= trainPrice,
      };
    });
    const tier = this.tier();
    const next = this.nextGame();
    const nextKey = this.nextKey;
    const schedule: ScheduleRow[] = [];
    if (season) {
      const row = (game: SeasonGame, number: number, key: GameKey): ScheduleRow => {
        const { result } = game;
        const ours = game.home === MY_TEAM ? result?.home : result?.away;
        const theirs = game.home === MY_TEAM ? result?.away : result?.home;
        const verdict = !result || !mine(game) || ours === undefined || theirs === undefined ? null : ours > theirs ? 'W' : ours < theirs ? 'L' : key === 'playoff' && season.champion === MY_TEAM ? 'W' : key === 'playoff' ? 'L' : 'T';
        return {
          number,
          away: teamName(season, roster, game.away),
          home: teamName(season, roster, game.home),
          score: result ? `${result.away} to ${result.home}${inningsNote(result)}` : null,
          mine: mine(game),
          verdict,
          next: nextKey === key,
        };
      };
      season.games.forEach((game, index) => schedule.push(row(game, index + 1, index)));
      if (season.playoff) schedule.push(row(season.playoff, 0, 'playoff'));
    }
    const top = tierIndex(tier) >= STADIUM_TIERS.length - 1;
    const upgradeNote =
      this.economy.rules.upgradeNeedsChampionship && !top && !this.championships.has(tier) ? `Win the ${TIER_NAMES[tier]} championship to unlock the next ballpark upgrade.` : '';
    return {
      name: roster.name,
      money,
      roster: rows,
      tier,
      tierName: TIER_NAMES[tier],
      seasonTier: season ? TIER_NAMES[season.tier] : null,
      standings: season ? standings(season, roster) : [],
      schedule,
      next,
      busy: this.busy || this.runner.busy,
      status: this.statusLine(),
      canStart: this.canStart,
      championships: STADIUM_TIERS.filter((id) => this.championships.has(id)).map((id) => TIER_NAMES[id]),
      champion: season && season.champion !== null ? teamName(season, roster, season.champion) : null,
      upgradeNote,
      office: this.office,
      entire: this.entire,
      momentum: Math.round(this.momentum),
      glow: Math.round(this.momentumState.glow),
    };
  }

  private statusLine(): string {
    const { season, roster } = this;
    if (!season || !roster) return 'No season yet. Start one to play the league at this ballpark.';
    const sim = this.simulated;
    if (sim) return `Simulating: ${sim.runs[0] ?? 0} to ${sim.runs[1] ?? 0}, ${sim.top ? 'top' : 'bottom'} of inning ${sim.inning}`;
    if (this.live !== null) return 'Your game is on at the ballpark.';
    if (this.queuedAt) return `Your game waits for you: walk into the ballpark to play ${POSITION_NAMES[this.queuedAt].toLowerCase()}.`;
    if (season.champion !== null) return season.champion === MY_TEAM ? 'Champions! Start a new season when you are ready.' : `The ${teamName(season, roster, season.champion)} won the championship. Start a new season to try again.`;
    if (this.running.size > 0) return 'The other teams are playing their games.';
    if (season.playoff && this.nextKey === null) return 'The playoff is being played.';
    const next = this.nextGame();
    if (next && !next.due) return `Your next game starts ${next.when}. Come to the ballpark then: walking onto the field brings up this screen to play or simulate it.`;
    if (next) return 'Your next game is on now: play it or simulate it.';
    return '';
  }
}
