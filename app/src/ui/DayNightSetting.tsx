import { useState } from 'react';
import { REAL_SECONDS_PER_DAY } from '../game/time/GameClock.js';
import type { DayNightSettingProps } from './DayNightSettingProps.js';

/** Turns the automatic day and night cycle on or off; the Day and Night toggle works either way. */
export function DayNightSetting({ clock }: DayNightSettingProps) {
  const [automatic, setAutomatic] = useState(clock.automatic);
  const toggle = () => {
    clock.automatic = !clock.automatic;
    setAutomatic(clock.automatic);
  };
  return (
    <button type="button" className="menu__button menu__setting" role="switch" aria-checked={automatic} onClick={toggle}>
      <span>Automatic day and night</span>
      <span className="menu__setting-state">{automatic ? 'On' : 'Off'}</span>
      <span className="menu__setting-note">
        {automatic ? `A full day takes ${REAL_SECONDS_PER_DAY / 60} minutes.` : 'The time of day stays where you set it.'}
      </span>
    </button>
  );
}
