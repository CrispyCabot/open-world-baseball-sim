import { MAX_MOMENTUM, MIN_MOMENTUM, MOMENTUM_PRESETS, momentumName } from '@owbs/shared';
import { useState } from 'react';
import { MomentumMeter } from './MomentumMeter.js';
import { momentumEffects } from './momentumEffects.js';
import type { MomentumSettingProps } from './MomentumSettingProps.js';

/** Sets the team's momentum outright, to try packed or empty stands and hot or cold concession sales. */
export function MomentumSetting({ momentum, onChange }: MomentumSettingProps) {
  const [current, setCurrent] = useState(momentum);
  const [note, setNote] = useState('');
  const change = (value: number) => {
    setNote(onChange(value));
    setCurrent(momentum());
  };
  if (current === null) return <p className="menu__hint">Buy the ballpark to get its team, then set its momentum here.</p>;
  return (
    <div className="menu__controls">
      <p className="menu__hint">
        How hot the team is. Wins, making the playoff and the championship raise it; losses lower it. {momentumEffects(current)}
      </p>
      <label className="menu__field menu__stat">
        <MomentumMeter momentum={current} />
        <input type="range" min={MIN_MOMENTUM} max={MAX_MOMENTUM} step={5} value={current} aria-label="Momentum" onChange={(event) => change(Number(event.target.value))} />
      </label>
      <div className="menu__presets">
        {MOMENTUM_PRESETS.map((preset) => (
          <button key={preset} type="button" className="menu__button" aria-pressed={current === preset} onClick={() => change(preset)}>
            {momentumName(preset)}
          </button>
        ))}
      </div>
      {note && <p className="menu__hint">{note}</p>}
    </div>
  );
}
