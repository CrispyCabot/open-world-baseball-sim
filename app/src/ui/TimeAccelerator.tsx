import { useState } from 'react';
import { MAX_TIME_SCALE, MIN_TIME_SCALE } from '../game/time/GameClock.js';
import type { TimeAcceleratorProps } from './TimeAcceleratorProps.js';

const PRESETS = [1, 10, 50, 100];

/** Speeds up the game clock only, for testing anything that runs on game time; physics and timers stay real time. */
export function TimeAccelerator({ clock, automatic }: TimeAcceleratorProps) {
  const [scale, setScale] = useState(clock.scale);
  const change = (value: number) => {
    clock.scale = value;
    setScale(clock.scale);
  };
  return (
    <div className="menu__controls">
      <p className="menu__hint">
        Runs the game clock faster so days pass quickly. The time of day and your stores' sales speed up; driving, fielding
        and practice time keep their normal pace. {automatic ? '' : 'Automatic day and night is off, so the clock and the stores are stopped.'}
      </p>
      <label className="menu__field menu__stat">
        <span className="menu__stat-head">
          <strong>Time speed</strong>
          <span className="menu__stat-value">{scale}x</span>
        </span>
        <input type="range" min={MIN_TIME_SCALE} max={MAX_TIME_SCALE} step={1} value={scale} onChange={(event) => change(Number(event.target.value))} />
      </label>
      <div className="menu__presets">
        {PRESETS.map((preset) => (
          <button key={preset} type="button" className="menu__button" aria-pressed={scale === preset} onClick={() => change(preset)}>
            {preset}x
          </button>
        ))}
      </div>
    </div>
  );
}
