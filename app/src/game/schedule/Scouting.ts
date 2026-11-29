import {
  MAX_LEVEL,
  OPPONENT_LEVELS,
  SCHEDULE,
  SCOUTING,
  SCOUT_ROUNDING,
  STADIUM_TIERS,
  TIER_NAMES,
  formatMoney,
  scoutLevel,
  scoutPay,
  type PlayerStats,
  type StadiumTier,
} from '@owbs/shared';
import type * as THREE from 'three';
import type { GamePosition } from '../practiceGame/GamePosition.js';
import { POSITION_NAMES } from '../practiceGame/lineup.js';
import { pick } from '../random.js';
import { FIRST_NAMES, LAST_NAMES } from '../team/names.js';
import { botRoster } from '../team/roster.js';
import type { PracticeRep } from './PracticeRep.js';
import type { Schedule } from './Schedule.js';
import type { ScoutDrill } from './ScoutDrill.js';
import type { ScoutNpc } from './ScoutNpc.js';
import type { ScoutOffer } from './ScoutOffer.js';
import type { ScoutOfferView } from './ScoutOfferView.js';

const HOUR = 3600;
/** Real seconds the scout may take to walk up before the offer comes anyway. */
const WALK_LIMIT = 15;

const DRILL_NAMES: Record<ScoutDrill, string> = {
  batting: 'batting practice',
  groundBalls: 'ground ball practice',
  flyBalls: 'fly ball practice',
  pitching: 'pitching practice',
  bench: 'bench press',
  treadmill: 'treadmill work',
  cage: 'swings in the cage',
  mound: 'bullpen session',
};

/** Where a scout who liked a practice wants you to play. */
const DRILL_POSITIONS: Record<ScoutDrill, GamePosition> = {
  batting: 'firstBase',
  groundBalls: 'shortstop',
  flyBalls: 'centreField',
  pitching: 'pitcher',
  bench: 'thirdBase',
  treadmill: 'centreField',
  cage: 'leftField',
  mound: 'pitcher',
};

/** The league a team of this level plays in: the highest tier whose weakest team is no better. */
function tierFor(level: number): StadiumTier {
  return [...STADIUM_TIERS].reverse().find((tier) => OPPONENT_LEVELS[tier][0] <= level) ?? 'sandlot';
}

/**
 * Scouts watch your practices and training. A good rep may bring one over, more likely the higher your level and the
 * better your recent form, with an offer to play one game for their team that pays only once it is played to the end.
 */
export class Scouting {
  /** Recent practice form, 0 to 1. */
  form = 0.5;
  /** The scout's offer screen wants to open. */
  onOffer: () => void = () => {};
  private offer: ScoutOffer | null = null;
  private walking = 0;
  private shown = false;

  constructor(
    private readonly schedule: Schedule,
    private readonly stats: Readonly<PlayerStats>,
    private readonly npc: ScoutNpc,
    private readonly now: () => number,
  ) {}

  get level(): number {
    return scoutLevel(this.stats);
  }

  /** Scores a rep into form and, for a good one, maybe sends a scout over; with `walk` off, such as indoors in town, the offer comes at once. */
  rep(rep: PracticeRep, player: THREE.Vector3, walk = true) {
    const keep = (1 - SCOUTING.formWeight) ** rep.weight;
    this.form = this.form * keep + rep.quality * (1 - keep);
    if (rep.quality < SCOUTING.goodRep || this.offer || this.schedule.scouted || this.now() < this.schedule.nextScoutAt) return;
    const [low, high] = SCOUTING.chance;
    const [cold, hot] = SCOUTING.formChance;
    const chance = (low + ((high - low) * (this.level - 1)) / (MAX_LEVEL - 1)) * (cold + (hot - cold) * this.form);
    if (Math.random() >= 1 - (1 - chance) ** rep.weight) return;
    this.offer = this.makeOffer(rep.drill);
    this.walking = 0;
    this.shown = false;
    if (!walk || !this.npc.come(player)) this.present();
  }

  private makeOffer(drill: ScoutDrill): ScoutOffer {
    const level = Math.round(this.level * 10) / 10;
    const tier = tierFor(level);
    const taken = new Set<string>();
    const team = botRoster(tier, level, taken);
    const opponent = botRoster(tier, Math.min(MAX_LEVEL, Math.max(1, level + Math.random() - 0.5)), taken);
    const spread = 1 + SCOUTING.spread * (Math.random() * 2 - 1);
    const pay = Math.max(SCOUT_ROUNDING, Math.round((scoutPay(level, this.form) * spread) / SCOUT_ROUNDING) * SCOUT_ROUNDING);
    const start = this.schedule.slotFrom(SCHEDULE.scoutLead, 2);
    return { game: { kind: 'scouted', start, pay, position: DRILL_POSITIONS[drill], team, opponent }, scout: `${pick(Math.random, FIRST_NAMES)} ${pick(Math.random, LAST_NAMES)}`, drill, tier, level };
  }

  private present() {
    if (this.shown) return;
    this.shown = true;
    this.onOffer();
  }

  /** Walks the scout up while the player is free to talk; anything else, such as driving off, calls the offer off. */
  update(dt: number, player: THREE.Vector3, free: boolean) {
    const arrived = this.npc.update(dt, player);
    if (!this.offer || this.shown) return;
    if (!free) {
      this.offer = null;
      this.npc.leave();
      return;
    }
    this.walking += dt;
    if (arrived || this.walking > WALK_LIMIT) this.present();
  }

  /** What the offer screen shows, or null when no scout is asking. */
  view(entire: boolean): ScoutOfferView | null {
    const { offer } = this;
    if (!offer || !this.shown) return null;
    const when = this.schedule.when(offer.game.start);
    return {
      scout: offer.scout,
      drill: DRILL_NAMES[offer.drill],
      team: offer.game.team.name,
      opponent: offer.game.opponent.name,
      league: TIER_NAMES[offer.tier],
      level: offer.level,
      when: `${when.day.toLowerCase()} at ${when.time}`,
      pay: offer.game.pay,
      position: offer.game.position,
      entire,
    };
  }

  /** Takes or turns down the offer on the screen; either way the next scout waits a while. Returns what to tell the player. */
  answer(accept: boolean, position: GamePosition): string {
    const { offer } = this;
    this.offer = null;
    this.npc.leave();
    if (!offer) return '';
    this.schedule.nextScoutAt = this.now() + SCOUTING.cooldownHours * HOUR;
    if (!accept) return `You turned down the ${offer.game.team.name}`;
    const game = this.schedule.book({ ...offer.game, position });
    const when = this.schedule.when(game.start);
    return `Booked: ${POSITION_NAMES[position].toLowerCase()} for the ${offer.game.team.name}, ${when.day.toLowerCase()} at ${when.time}, ${formatMoney(offer.game.pay)} when played to the end. It is on your schedule`;
  }
}
