import { ACTION_LABELS, ACTIONS, DEFAULT_CONTROLS, type Action } from '@owbs/shared';
import { useEffect, useState } from 'react';
import type { ControlsPanelProps } from './ControlsPanelProps.js';
import { keyLabel } from './keyLabel.js';

const FIXED: [string, string][] = [
  ['Mouse', 'Look around'],
  ['Left click', 'Hold to load a swing, let go to swing'],
  ['1 to 9', 'Pick an option on the board'],
  ['Wheel', 'Zoom the camera'],
  ['Esc', 'Pause, or close any screen'],
];

const SLOTS = 3;

export function ControlsPanel({ input, controls, onChange }: ControlsPanelProps) {
  const [waiting, setWaiting] = useState<{ action: Action; slot: number } | null>(null);

  useEffect(
    () => () => {
      input.capture = null;
    },
    [input],
  );

  const bind = (action: Action, slot: number) => {
    setWaiting({ action, slot });
    input.capture = (code) => {
      setWaiting(null);
      if (code === 'Escape') return;
      const next = [...controls.keys[action]];
      next[slot] = code;
      onChange({ ...controls, keys: { ...controls.keys, [action]: [...new Set(next)].slice(0, SLOTS) } });
    };
  };

  const unbind = (action: Action, slot: number) => {
    onChange({ ...controls, keys: { ...controls.keys, [action]: controls.keys[action].filter((_, index) => index !== slot) } });
  };

  return (
    <div className="menu__controls">
      <p className="menu__hint">Click a key, then press the new one. Esc cancels and right click clears it.</p>
      <div className="menu__bindings">
        {ACTIONS.map((action) => (
          <div className="menu__binding" key={action}>
            <span>{ACTION_LABELS[action]}</span>
            {Array.from({ length: SLOTS }, (_, slot) => {
              const code = controls.keys[action][slot];
              const listening = waiting?.action === action && waiting.slot === slot;
              return (
                <button
                  type="button"
                  key={slot}
                  className={`menu__key${listening ? ' menu__key--listening' : ''}`}
                  onClick={() => bind(action, Math.min(slot, controls.keys[action].length))}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    if (code) unbind(action, slot);
                  }}
                >
                  {listening ? 'Press a key' : code ? keyLabel(code) : '+'}
                </button>
              );
            })}
          </div>
        ))}
        {FIXED.map(([key, action]) => (
          <div className="menu__binding menu__binding--fixed" key={key}>
            <span>{action}</span>
            <span className="menu__key menu__key--fixed">{key}</span>
          </div>
        ))}
      </div>
      <label className="menu__field">
        <span>Mouse sensitivity {controls.mouseSensitivity.toFixed(1)}</span>
        <input
          type="range"
          min={0.2}
          max={3}
          step={0.1}
          value={controls.mouseSensitivity}
          onChange={(event) => onChange({ ...controls, mouseSensitivity: Number(event.target.value) })}
        />
      </label>
      <label className="menu__check">
        <input type="checkbox" checked={controls.invertY} onChange={(event) => onChange({ ...controls, invertY: event.target.checked })} />
        Invert looking up and down
      </label>
      <button type="button" className="menu__button" onClick={() => onChange(DEFAULT_CONTROLS)}>
        Reset to defaults
      </button>
    </div>
  );
}
