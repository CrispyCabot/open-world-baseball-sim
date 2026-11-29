import { useEffect, useState } from 'react';
import { formatTime } from '../game/time/formatTime.js';
import type { GameClockChipProps } from './GameClockChipProps.js';

const REFRESH_MS = 100;

function label(seconds: number, scale: number): string {
  return scale > 1 ? `${formatTime(seconds)} ${scale}x` : formatTime(seconds);
}

/** The HUD's game time, with a sun by day and a moon by night; it rerenders itself, at most ten times a second. */
export function GameClockChip({ clock, night }: GameClockChipProps) {
  const [text, setText] = useState(() => label(clock.secondsOfDay, clock.scale));
  useEffect(() => {
    let shownAt = 0;
    let shown = '';
    return clock.listen(() => {
      const now = performance.now();
      if (now - shownAt < REFRESH_MS) return;
      const next = label(clock.secondsOfDay, clock.scale);
      if (next === shown) return;
      shownAt = now;
      shown = next;
      setText(next);
    });
  }, [clock]);
  return (
    <span className="game__clock" aria-label={`Game time ${text}`}>
      <svg className={`game__clock-icon game__clock-icon--${night ? 'moon' : 'sun'}`} viewBox="0 0 16 16" aria-hidden="true">
        {night ? (
          <path d="M10.5 2.2a6 6 0 1 0 3.3 9.6 5 5 0 0 1-3.3-9.6z" />
        ) : (
          <>
            <circle cx="8" cy="8" r="3.2" />
            <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6 13 13M3 13l1.4-1.4M11.6 4.4 13 3" />
          </>
        )}
      </svg>
      {text}
    </span>
  );
}
