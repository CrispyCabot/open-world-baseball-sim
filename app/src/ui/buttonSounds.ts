import { audio } from '../game/audio/audio.js';

const SILENT_PARTS = '.touch-buttons, .touch-stick, [data-sound="none"]';

function soundFor(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  const control = target.closest('button, label, input[type="checkbox"]');
  if (!control || control.closest(SILENT_PARTS)) return null;
  if (control instanceof HTMLLabelElement && !control.querySelector('input[type="checkbox"]')) return null;
  if (control instanceof HTMLButtonElement && control.disabled) return null;
  if (control.getAttribute('role') === 'tab') return control.getAttribute('aria-selected') === 'true' ? null : 'ui.tab';
  return 'ui.press';
}

/**
 * Every button and switch on the page ticks when pressed, from one listener: on pointerdown so a tap sounds at once,
 * and on keyboard clicks (detail 0). Gameplay touch buttons and anything marked data-sound="none" stay quiet.
 */
export function installButtonSounds(target: Window) {
  const sound = (event: Event) => {
    const name = soundFor(event.target);
    if (name) audio.play(name);
  };
  target.addEventListener('pointerdown', (event) => event.button === 0 && sound(event), { capture: true, passive: true });
  target.addEventListener('click', (event) => event.detail === 0 && sound(event), { capture: true, passive: true });
}
