import {
  BATTING_PRACTICE_MINUTES,
  BATTING_PRACTICE_PRICE,
  PROPERTY_PRICES,
  STARTING_MONEY,
  type Property,
} from '@owbs/shared';

/** The player's money, what they own and the batting practice time they have paid for. */
export class Economy {
  money = STARTING_MONEY;
  readonly owned = new Set<Property>();
  practiceSecondsLeft = 0;

  owns(property: Property): boolean {
    return this.owned.has(property);
  }

  /** Practice is free on an owned field; otherwise it uses paid time, buying a new block when none is left. */
  startPractice(): boolean {
    if (this.owns('ballpark') || this.practiceSecondsLeft > 0) return true;
    if (!this.spend(BATTING_PRACTICE_PRICE)) return false;
    this.practiceSecondsLeft = BATTING_PRACTICE_MINUTES * 60;
    return true;
  }

  /** Counts paid practice down; false once the time has run out. */
  tickPractice(dt: number): boolean {
    if (this.owns('ballpark')) return true;
    this.practiceSecondsLeft = Math.max(0, this.practiceSecondsLeft - dt);
    return this.practiceSecondsLeft > 0;
  }

  buy(property: Property): boolean {
    if (this.owns(property) || !this.spend(PROPERTY_PRICES[property])) return false;
    this.owned.add(property);
    this.practiceSecondsLeft = 0;
    return true;
  }

  private spend(amount: number): boolean {
    if (this.money < amount) return false;
    this.money -= amount;
    return true;
  }
}
