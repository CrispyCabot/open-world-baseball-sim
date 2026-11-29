import {
  DEFAULT_GAME_MODE,
  PRACTICE_MINUTES,
  PRACTICE_PRICE,
  PROPERTY_PRICES,
  SPECIAL_CAR_PRICES,
  gameModeRules,
  type GameMode,
  type GameModeRules,
  type Property,
  type SpecialCar,
} from '@owbs/shared';

/** The player's money, what they own, the practice time they have paid for and the game mode's rules on spending. */
export class Economy {
  mode: GameMode = DEFAULT_GAME_MODE;
  private cash = gameModeRules(DEFAULT_GAME_MODE).startingMoney;
  /** Told of every change to the money, by how much, for the money sounds. */
  onChange: (delta: number) => void = () => {};
  readonly owned = new Set<Property>();
  /** Special cars bought in a mode that does not unlock them. */
  readonly cars = new Set<SpecialCar>();
  practiceSecondsLeft = 0;

  get money(): number {
    return this.cash;
  }

  set money(value: number) {
    const delta = value - this.cash;
    this.cash = value;
    if (delta !== 0) this.onChange(delta);
  }

  get rules(): Readonly<GameModeRules> {
    return gameModeRules(this.mode);
  }

  /** Fixes the mode of a new game and hands out its starting money; a restored save then sets its own money. */
  begin(mode: GameMode) {
    this.mode = mode;
    this.cash = this.rules.startingMoney;
  }

  owns(property: Property): boolean {
    return this.owned.has(property);
  }

  hasCar(car: SpecialCar): boolean {
    return this.rules.specialCarsUnlocked || this.cars.has(car);
  }

  buyCar(car: SpecialCar): boolean {
    if (this.hasCar(car) || !this.spend(SPECIAL_CAR_PRICES[car])) return false;
    this.cars.add(car);
    return true;
  }

  /** Practice is free on an owned field; otherwise any drill runs on paid time. */
  get canPractice(): boolean {
    return this.owns('ballpark') || this.practiceSecondsLeft > 0;
  }

  /** Adds one block of practice time to whatever is left. */
  buyPractice(): boolean {
    if (this.owns('ballpark') || !this.spend(PRACTICE_PRICE)) return false;
    this.practiceSecondsLeft += PRACTICE_MINUTES * 60;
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

  spend(amount: number): boolean {
    if (this.money < amount) return false;
    this.money -= amount;
    return true;
  }
}
