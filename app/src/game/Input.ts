import { type Action, type Controls, DEFAULT_CONTROLS } from '@owbs/shared';

export class Input {
  private readonly held = new Set<string>();
  private controls: Controls = DEFAULT_CONTROLS;
  private lookX = 0;
  private lookY = 0;
  private zoomSteps = 0;
  private jumpAt = -Infinity;
  private interact = false;
  private steal = false;
  private shot = false;
  private dive = false;
  private headlights = false;
  private mouseSwing = false;
  private digit: number | null = null;
  private pick: { x: number; y: number } | null = null;
  private run = 0;
  private touchMove = { x: 0, y: 0 };
  private enabled = true;
  private leaps = true;
  /** Set while the controls menu waits for a key to bind; it receives the next key instead of the game. */
  capture: ((code: string) => void) | null = null;
  touchSprint = false;
  touchCrouch = false;
  touchBrake = false;
  touchSwing = false;
  touchBoost = false;
  onToggleNight: () => void = () => {};
  onToggleMap: () => void = () => {};

  constructor(private readonly element: HTMLElement) {
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.clear);
    document.addEventListener('mousemove', this.mouseMove);
    element.addEventListener('wheel', this.wheel, { passive: false });
    element.addEventListener('mousedown', this.mouseDown);
    window.addEventListener('mouseup', this.mouseUp);
  }

  dispose() {
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
    window.removeEventListener('blur', this.clear);
    document.removeEventListener('mousemove', this.mouseMove);
    this.element.removeEventListener('wheel', this.wheel);
    this.element.removeEventListener('mousedown', this.mouseDown);
    window.removeEventListener('mouseup', this.mouseUp);
  }

  get settings(): Controls {
    return this.controls;
  }

  setControls(controls: Controls) {
    this.controls = controls;
    this.held.clear();
  }

  /** Off while a menu is open, so keys and clicks do nothing in the world. */
  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) this.clear();
  }

  /** x is right, y is forward, both in -1..1. */
  move(): { x: number; y: number } {
    const x = this.touchMove.x + (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
    const y = this.touchMove.y + (this.down('forward') ? 1 : 0) - (this.down('back') ? 1 : 0);
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length } : { x, y };
  }

  sprinting(): boolean {
    return this.touchSprint || this.down('sprint');
  }

  /** Sprint doubles as boost behind the wheel; on touch the boost button is held instead. */
  boosting(): boolean {
    return this.touchBoost || this.down('sprint');
  }

  crouching(): boolean {
    return this.touchCrouch || this.down('crouch');
  }

  /** Jump and dive work only where the control context leaves them on; elsewhere their presses are dropped. */
  setLeaps(on: boolean) {
    this.leaps = on;
    if (on) return;
    this.jumpAt = -Infinity;
    this.dive = false;
  }

  /** A press counts for a short window so a jump just before landing still fires. */
  takeJump(now: number, window: number): boolean {
    if (now - this.jumpAt > window) return false;
    this.jumpAt = -Infinity;
    return true;
  }

  takeLook(): { x: number; y: number } {
    const { mouseSensitivity, invertY } = this.controls;
    const look = { x: this.lookX * mouseSensitivity, y: this.lookY * mouseSensitivity * (invertY ? -1 : 1) };
    this.lookX = 0;
    this.lookY = 0;
    return look;
  }

  /** Raw screen movement (right and down) scaled by sensitivity but never inverted, for aiming the bat. */
  takeAim(): { x: number; y: number } {
    const { mouseSensitivity } = this.controls;
    const aim = { x: this.lookX * mouseSensitivity, y: this.lookY * mouseSensitivity };
    this.lookX = 0;
    this.lookY = 0;
    return aim;
  }

  takeZoom(): number {
    const steps = this.zoomSteps;
    this.zoomSteps = 0;
    return steps;
  }

  handbrake(): boolean {
    return this.down('handbrake') || this.touchBrake;
  }

  swinging(): boolean {
    return this.mouseSwing || this.touchSwing;
  }

  /** A number key pressed since the last call, 0 to 9. */
  takeDigit(): number | null {
    const digit = this.digit;
    this.digit = null;
    return digit;
  }

  takeInteract(): boolean {
    const pressed = this.interact;
    this.interact = false;
    return pressed;
  }

  pressInteract() {
    this.interact = true;
  }

  takeSteal(): boolean {
    const pressed = this.steal;
    this.steal = false;
    return pressed;
  }

  pressSteal() {
    this.steal = true;
  }

  /** A left click or the touch Shoot button since the last call; only fired while a gun is out. */
  takeShot(): boolean {
    const pressed = this.shot;
    this.shot = false;
    return pressed;
  }

  pressShot() {
    this.shot = true;
  }

  takeDive(): boolean {
    const pressed = this.dive;
    this.dive = false;
    return pressed;
  }

  pressHeadlights() {
    this.headlights = true;
  }

  takeHeadlights(): boolean {
    const pressed = this.headlights;
    this.headlights = false;
    return pressed;
  }

  pressDive() {
    if (this.leaps) this.dive = true;
  }

  /** A tap on the screen at (x, y) in -1..1 device coordinates, up positive, for picking something in the world. */
  pressPick(x: number, y: number) {
    this.pick = { x, y };
  }

  takePick(): { x: number; y: number } | null {
    const pick = this.pick;
    this.pick = null;
    return pick;
  }

  /** A touch press to take the next base (1) or go back (-1). */
  pressRun(direction: 1 | -1) {
    this.run = direction;
  }

  takeRun(): number {
    const run = this.run;
    this.run = 0;
    return run;
  }

  pressJump() {
    if (this.leaps) this.jumpAt = performance.now() / 1000;
  }

  addLook(x: number, y: number) {
    this.lookX += x;
    this.lookY += y;
  }

  setTouchMove(x: number, y: number) {
    this.touchMove = { x, y };
  }

  private down(action: Action): boolean {
    return this.controls.keys[action].some((code) => this.held.has(code));
  }

  private bound(action: Action, code: string): boolean {
    return this.controls.keys[action].includes(code);
  }

  private readonly keyDown = (event: KeyboardEvent) => {
    if (this.capture) {
      event.preventDefault();
      const capture = this.capture;
      this.capture = null;
      capture(event.code);
      return;
    }
    if (!this.enabled) return;
    if (event.code === 'Space') event.preventDefault();
    if (!event.repeat) {
      if (this.bound('jump', event.code)) this.pressJump();
      if (this.bound('night', event.code)) this.onToggleNight();
      if (this.bound('minimap', event.code)) this.onToggleMap();
      if (this.bound('use', event.code)) this.pressInteract();
      if (this.bound('steal', event.code)) this.pressSteal();
      if (this.bound('dive', event.code)) this.pressDive();
      if (this.bound('headlights', event.code)) this.pressHeadlights();
      const digit = /^Digit([0-9])$/.exec(event.code)?.[1];
      if (digit !== undefined) this.digit = Number(digit);
    }
    this.held.add(event.code);
  };

  private readonly keyUp = (event: KeyboardEvent) => {
    this.held.delete(event.code);
  };

  private readonly clear = () => {
    this.held.clear();
    this.mouseSwing = false;
    this.interact = false;
    this.steal = false;
    this.shot = false;
    this.dive = false;
    this.headlights = false;
    this.pick = null;
    this.run = 0;
    this.jumpAt = -Infinity;
    this.touchMove = { x: 0, y: 0 };
    this.touchBoost = false;
    this.touchBrake = false;
    this.touchSwing = false;
  };

  private readonly mouseDown = (event: MouseEvent) => {
    if (event.button !== 0 || !this.enabled || document.pointerLockElement !== this.element) return;
    this.mouseSwing = true;
    this.shot = true;
  };

  private readonly mouseUp = (event: MouseEvent) => {
    if (event.button === 0) this.mouseSwing = false;
  };

  private readonly mouseMove = (event: MouseEvent) => {
    if (this.enabled && document.pointerLockElement === this.element) this.addLook(event.movementX, event.movementY);
  };

  private readonly wheel = (event: WheelEvent) => {
    event.preventDefault();
    if (this.enabled) this.zoomSteps += Math.sign(event.deltaY);
  };
}
