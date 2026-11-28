const MOVE_KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export class Input {
  private readonly held = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  private zoomSteps = 0;
  private jumpAt = -Infinity;
  private interact = false;
  private mouseSwing = false;
  private digit: number | null = null;
  private touchMove = { x: 0, y: 0 };
  touchSprint = false;
  touchCrouch = false;
  touchBrake = false;
  touchSwing = false;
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

  /** x is right, y is forward, both in -1..1. */
  move(): { x: number; y: number } {
    let x = this.touchMove.x;
    let y = this.touchMove.y;
    for (const code of this.held) {
      const direction = MOVE_KEYS[code];
      if (direction) {
        x += direction[0];
        y += direction[1];
      }
    }
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length } : { x, y };
  }

  sprinting(): boolean {
    return this.touchSprint || this.held.has('ShiftLeft') || this.held.has('ShiftRight');
  }

  crouching(): boolean {
    return this.touchCrouch || this.held.has('KeyC');
  }

  /** A press counts for a short window so a jump just before landing still fires. */
  takeJump(now: number, window: number): boolean {
    if (now - this.jumpAt > window) return false;
    this.jumpAt = -Infinity;
    return true;
  }

  takeLook(): { x: number; y: number } {
    const look = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return look;
  }

  takeZoom(): number {
    const steps = this.zoomSteps;
    this.zoomSteps = 0;
    return steps;
  }

  handbrake(): boolean {
    return this.held.has('Space') || this.touchBrake;
  }

  swinging(): boolean {
    return this.mouseSwing || this.touchSwing;
  }

  /** A number key pressed since the last call, 1 to 9. */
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

  pressJump() {
    this.jumpAt = performance.now() / 1000;
  }

  addLook(x: number, y: number) {
    this.lookX += x;
    this.lookY += y;
  }

  setTouchMove(x: number, y: number) {
    this.touchMove = { x, y };
  }

  private readonly keyDown = (event: KeyboardEvent) => {
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) this.pressJump();
    }
    if (event.code === 'KeyN' && !event.repeat) this.onToggleNight();
    if (event.code === 'KeyM' && !event.repeat) this.onToggleMap();
    if ((event.code === 'KeyE' || event.code === 'KeyF') && !event.repeat) this.pressInteract();
    const digit = /^Digit([1-9])$/.exec(event.code)?.[1];
    if (digit && !event.repeat) this.digit = Number(digit);
    this.held.add(event.code);
  };

  private readonly keyUp = (event: KeyboardEvent) => {
    this.held.delete(event.code);
  };

  private readonly clear = () => {
    this.held.clear();
    this.mouseSwing = false;
  };

  private readonly mouseDown = (event: MouseEvent) => {
    if (event.button === 0 && document.pointerLockElement === this.element) this.mouseSwing = true;
  };

  private readonly mouseUp = (event: MouseEvent) => {
    if (event.button === 0) this.mouseSwing = false;
  };

  private readonly mouseMove = (event: MouseEvent) => {
    if (document.pointerLockElement === this.element) this.addLook(event.movementX, event.movementY);
  };

  private readonly wheel = (event: WheelEvent) => {
    event.preventDefault();
    this.zoomSteps += Math.sign(event.deltaY);
  };
}
