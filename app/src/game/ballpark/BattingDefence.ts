import { DEFAULT_PLAYER_STATS, type PlayerStats } from '@owbs/shared';
import type * as THREE from 'three';
import type { Avatar } from '../Avatar.js';
import type { BaseRunner } from '../practiceGame/BaseRunner.js';
import { Defence } from '../practiceGame/Defence.js';
import { GameScore } from '../practiceGame/GameScore.js';
import { GameView } from '../practiceGame/GameView.js';
import { readOutcome } from '../practiceGame/outcome.js';
import { PlayerRunner } from '../practiceGame/PlayerRunner.js';
import type { PlayOutcome } from '../practiceGame/PlayOutcome.js';
import { runningPrompt } from '../practiceGame/runningPrompt.js';
import { playOver, setUpPlay } from '../practiceGame/simulate.js';
import type { FieldingPlay } from './fielding/FieldingPlay.js';
import type { HitResult } from './HitResult.js';

/**
 * The nine bots behind batting practice and the play after contact, on the practice game's own engine: every ball in
 * play is fielded live and the player runs it out on their own feet with the bases empty. Lives in field space.
 */
export class BattingDefence {
  readonly group: THREE.Group;
  stats: Readonly<PlayerStats> = DEFAULT_PLAYER_STATS;
  private readonly view = new GameView();
  private readonly runner = new PlayerRunner();
  private readonly me: BaseRunner;
  private readonly fielding: number;
  private play: FieldingPlay | null = null;
  private hit: HitResult | null = null;
  private done = false;

  constructor() {
    const score = new GameScore();
    this.me = score.batter;
    this.fielding = score.fielding;
    this.view.player = this.me;
    this.view.spareBat = false;
    this.group = this.view.group;
  }

  setVisible(visible: boolean) {
    this.view.setVisible(visible);
    if (!visible) this.clear();
  }

  pitcherPose(t: number | null) {
    this.view.pitcherPose(t);
  }

  /** True from contact until the play is over. */
  get live(): boolean {
    return this.play !== null && !this.done;
  }

  /** What the player on the bases should do next, while the play is live. */
  get prompt(): string {
    const runner = this.play?.state.runners.find((candidate) => candidate.base === 0);
    return this.live && this.play && runner ? runningPrompt(this.play.state, runner) : '';
  }

  /** The ball is in play: a fresh play with nobody on, the player as the batter running it out. */
  start(result: HitResult) {
    this.play = setUpPlay(new GameScore(), new Defence(null), { position: 'catcher', controller: null, stats: this.stats, runner: this.me, running: this.runner });
    this.play.hit(result);
    this.hit = result;
    this.done = false;
  }

  /** Ends any play and sends the fielders back to their spots. */
  clear() {
    this.play = null;
    this.hit = null;
    this.done = false;
  }

  /** One frame; at is the player's feet in field space. Returns the play's outcome on the frame it ends. */
  update(dt: number, at: THREE.Vector3, avatar: Avatar, batting: boolean): PlayOutcome | null {
    this.runner.at.copy(at);
    let outcome: PlayOutcome | null = null;
    const { play } = this;
    if (play && !this.done) {
      play.step(dt);
      if (playOver(play, 0)) {
        this.done = true;
        outcome = readOutcome(play.state, this.hit, 0);
      }
    }
    this.view.catcherHidden = batting && !play;
    this.view.draw(dt, play?.state ?? null, this.fielding, [this.me, null, null, null], null, avatar);
    return outcome;
  }
}
