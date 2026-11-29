import { formatMoney } from '@owbs/shared';
import { useState } from 'react';
import type { GamePosition } from '../game/practiceGame/GamePosition.js';
import { PLAYABLE, POSITION_NAMES } from '../game/practiceGame/lineup.js';
import { pressHandlers } from './pressHandlers.js';
import type { ScoutPanelProps } from './ScoutPanelProps.js';

/** A scout's offer to play one game for their team: when, where, the pay, and the position to play. Escape turns it down. */
export function ScoutPanel({ offer, onAnswer }: ScoutPanelProps) {
  const [position, setPosition] = useState<GamePosition>(offer.position);
  const [entire, setEntire] = useState(offer.entire);
  return (
    <div className="game__panel">
      <div className="game__card menu manage" role="dialog" aria-label="Scout's offer">
        <div className="menu__row">
          <h2 className="menu__title">A scout's offer</h2>
        </div>
        <p className="manage__summary">
          {offer.scout}, a scout for the {offer.team} of the {offer.league}, liked your {offer.drill}.
        </p>
        <p>
          They want you at {POSITION_NAMES[offer.position].toLowerCase()} {offer.when} at the ballpark, against the {offer.opponent}: seven innings, level {offer.level}, with fans
          in the stands.
        </p>
        <p className="scout__pay">{formatMoney(offer.pay)}</p>
        <p className="manage__hint">
          Paid only once the game is played to the end. Leave early or miss it and you get nothing. It goes on your schedule; when the time comes, walk onto the field to start it.
        </p>
        <label className="team__field">
          Play
          <select value={position} onChange={(event) => setPosition(event.target.value as GamePosition)}>
            {PLAYABLE.map((option) => (
              <option key={option} value={option}>
                {POSITION_NAMES[option]}
              </option>
            ))}
          </select>
        </label>
        <label className="menu__switch">
          <span>Play entire game: every pitch, not only the plays you are in</span>
          <input className="menu__switch-input" type="checkbox" role="switch" checked={entire} onChange={(event) => setEntire(event.target.checked)} />
        </label>
        <div className="team__buttons">
          <button type="button" className="game__play" {...pressHandlers(() => onAnswer(true, position, entire))}>
            Accept
          </button>
          <button type="button" className="game__option" {...pressHandlers(() => onAnswer(false, position, entire))}>
            Decline
          </button>
        </div>
      </div>
    </div>
  );
}
