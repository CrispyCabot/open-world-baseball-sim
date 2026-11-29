import { REAL_SECONDS_PER_DAY } from '../game/time/GameClock.js';
import type { DayNightSettingProps } from './DayNightSettingProps.js';

/** The Sandbox switch for the automatic day and night cycle; the Day and Night chip jumps the time either way. */
export function DayNightSetting({ automatic, onChange }: DayNightSettingProps) {
  return (
    <label className="menu__switch">
      <span className="menu__switch-text">
        <strong>Automatic day and night</strong>
        <span className="menu__stat-blurb">
          {automatic
            ? `On: a full day takes ${REAL_SECONDS_PER_DAY / 60} minutes.`
            : 'Off: the time of day stays where you set it with the Day or Night chip.'}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="menu__switch-input"
        checked={automatic}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
