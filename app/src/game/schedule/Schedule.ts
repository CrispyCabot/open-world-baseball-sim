import { DAY_SECONDS, GAME_SLOTS, SCHEDULE, formatMoney, type ScheduleState, type ScheduledGame, type ScoutedGame, type SeasonSlot } from '@owbs/shared';
import type { GameClock } from '../time/GameClock.js';
import { formatTime } from '../time/formatTime.js';
import type { ScheduleEntryView } from './ScheduleEntryView.js';
import type { ScheduleView } from './ScheduleView.js';
import type { SeasonLabel } from './SeasonLabel.js';

const HOUR = 3600;

type Booking = Omit<ScoutedGame, 'id'> | Omit<SeasonSlot, 'id'>;

/** Every booked game: scouted ones and the team's season games, each at a time on the game clock, open from its start until it is missed. */
export class Schedule {
  private games: ScheduledGame[] = [];
  private nextId = 0;
  nextScoutAt = 0;
  /** When the last game ended or the save loaded: a game is only missed a full window after this too. */
  private settledAt = 0;
  /** Names the season games, which the team knows about. */
  seasonLabel: (slot: SeasonSlot) => SeasonLabel | null = () => null;

  constructor(
    private readonly clock: GameClock,
    /** Whether the ballpark has its lights, so night slots can be booked. */
    private readonly lit: () => boolean,
  ) {}

  state(): ScheduleState {
    return { games: this.games.map((game) => ({ ...game })), nextId: this.nextId, nextScoutAt: this.nextScoutAt };
  }

  /** After the clock is restored, so games saved as due get a full window from now. */
  restore(state: ScheduleState) {
    this.games = state.games.map((game) => ({ ...game }));
    this.nextId = Math.max(state.nextId, ...this.games.map((game) => game.id + 1));
    this.nextScoutAt = state.nextScoutAt;
    this.settledAt = this.clock.elapsed;
  }

  get list(): readonly ScheduledGame[] {
    return this.games;
  }

  get scouted(): ScoutedGame | null {
    return this.games.find((game): game is ScoutedGame => game.kind === 'scouted') ?? null;
  }

  seasonSlot(season: number, key: SeasonSlot['key']): SeasonSlot | null {
    return this.games.find((game): game is SeasonSlot => game.kind === 'season' && game.season === season && game.key === key) ?? null;
  }

  /** The soonest free slot starting `lead` game hours from now or later; with `choices` above one, a random one of the first few. */
  slotFrom(lead: number, choices = 1): number {
    const earliest = this.clock.elapsed + lead * HOUR;
    const hours = this.lit() ? [...GAME_SLOTS.day, ...GAME_SLOTS.night] : [...GAME_SLOTS.day];
    const free: number[] = [];
    for (let day = Math.floor(earliest / DAY_SECONDS); free.length < choices; day++) {
      for (const hour of hours.sort((a, b) => a - b)) {
        const start = day * DAY_SECONDS + hour * HOUR;
        if (start >= earliest && this.games.every((game) => Math.abs(game.start - start) >= SCHEDULE.gap * HOUR)) free.push(start);
      }
    }
    return free[Math.floor(Math.random() * Math.min(choices, free.length))] ?? earliest;
  }

  book(booking: Booking): ScheduledGame {
    const game = { ...booking, id: this.nextId++ } as ScheduledGame;
    this.games.push(game);
    this.games.sort((a, b) => a.start - b.start);
    return game;
  }

  remove(id: number) {
    this.games = this.games.filter((game) => game.id !== id);
  }

  /** Drops what matches, such as an old season's games. */
  removeWhere(test: (game: ScheduledGame) => boolean) {
    this.games = this.games.filter((game) => !test(game));
  }

  isOpen(game: ScheduledGame): boolean {
    return this.clock.elapsed >= game.start;
  }

  /** A game ended, so the next one due gets a full window from now. */
  settle() {
    this.settledAt = this.clock.elapsed;
  }

  /** The games whose window has passed, taken off the schedule; none while a game is on. */
  takeMissed(gameOn: boolean): ScheduledGame[] {
    if (gameOn) return [];
    const now = this.clock.elapsed;
    const missed = this.games.filter((game) => now > Math.max(game.start, this.settledAt) + SCHEDULE.window * HOUR);
    if (missed.length > 0) this.games = this.games.filter((game) => !missed.includes(game));
    return missed;
  }

  /** "Today", "Tomorrow" or the day's number, then the time. */
  when(start: number): { day: string; time: string } {
    const day = Math.floor(start / DAY_SECONDS);
    const today = this.clock.day;
    return { day: day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : `Day ${day + 1}`, time: formatTime(start - day * DAY_SECONDS) };
  }

  /** The HUD's line for the next game a few hours ahead or open now; none while `playing` a booked game. */
  reminder(playing: boolean): string | null {
    const first = this.games[0];
    if (playing || !first) return null;
    if (this.isOpen(first)) return 'Game on now: walk onto the field';
    if (first.start - this.clock.elapsed > SCHEDULE.remind * HOUR) return null;
    const { day, time } = this.when(first.start);
    return `Game at ${time}${day === 'Today' ? '' : ` ${day.toLowerCase()}`}`;
  }

  view(playing = false): ScheduleView {
    const entries = this.games.flatMap((game): ScheduleEntryView[] => {
      const { day, time } = this.when(game.start);
      const open = this.isOpen(game);
      if (game.kind === 'scouted') {
        const matchup = `${game.team.name} vs ${game.opponent.name}`;
        return [{ id: game.id, day, time, kind: 'Scouted', matchup, stakes: `${formatMoney(game.pay)} when played to the end`, open }];
      }
      const label = this.seasonLabel(game);
      if (!label) return [];
      return [{ id: game.id, day, time, kind: game.key === 'playoff' ? 'Playoff' : 'Season', matchup: `${label.title}: ${label.matchup}`, stakes: label.stakes, open }];
    });
    return {
      entries,
      reminder: this.reminder(playing),
      note: `A game opens at its start time: walk onto the ballpark's field to play it. Leave it unplayed ${SCHEDULE.window} game hours and it is missed: a scouted game pays nothing, a season game is simulated.`,
    };
  }
}
