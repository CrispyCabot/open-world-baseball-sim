import type { MouseEvent, PointerEvent } from 'react';

const GHOST_CLICK_MS = 700;

let swallowUntil = 0;

function swallowGhostClick(event: globalThis.MouseEvent) {
  if (performance.now() > swallowUntil) return;
  swallowUntil = 0;
  event.preventDefault();
  event.stopPropagation();
}

if (typeof window !== 'undefined') window.addEventListener('click', swallowGhostClick, true);

// Acts on pointerdown so a tap works while other fingers are down, which
// suppresses click on mobile. The click that follows a tap is swallowed;
// keyboard activation (a click with detail 0) still acts.
export function pressHandlers(action: () => void) {
  return {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || event.currentTarget.disabled) return;
      swallowUntil = performance.now() + GHOST_CLICK_MS;
      action();
    },
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0) action();
    },
  };
}
