import { MAX_THIEVING_LEVEL, policeResponseSeconds, thievingLevel, thievingXpFor, type ThievingState } from '@owbs/shared';

/** The player's Thieving XP and level, and a toast each time the level goes up. */
export class Thieving {
  xp = 0;
  toast = '';
  toastId = 0;

  get level(): number {
    return thievingLevel(this.xp);
  }

  gain(xp: number) {
    if (xp <= 0) return;
    const before = this.level;
    this.xp += xp;
    const level = this.level;
    if (level === before) return;
    const response = policeResponseSeconds(level);
    this.toast = `Thieving up to level ${level}${level === MAX_THIEVING_LEVEL ? ' (max)' : ''}: police take ${response} s to respond`;
    this.toastId++;
  }

  setLevel(level: number) {
    this.xp = thievingXpFor(level);
  }

  state(): ThievingState {
    return { xp: this.xp };
  }

  restore(saved: ThievingState) {
    this.xp = saved.xp;
  }
}
