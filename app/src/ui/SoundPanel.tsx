import { useState } from 'react';
import { audio } from '../game/audio/audio.js';
import type { AudioSettings } from '../game/audio/AudioSettings.js';
import { DEFAULT_AUDIO_SETTINGS } from '../game/audio/settings.js';

type Level = 'master' | 'effects' | 'ambience' | 'ui';

const LEVELS: readonly { key: Level; name: string; blurb: string }[] = [
  { key: 'master', name: 'Master', blurb: 'Everything at once.' },
  { key: 'effects', name: 'Effects', blurb: 'Sounds of the world around you. Silent while the game is paused.' },
  { key: 'ambience', name: 'Ambience', blurb: 'Background sound that sets the scene. Silent while the game is paused.' },
  { key: 'ui', name: 'Menus', blurb: 'Buttons, tabs, menus opening and closing, money spent and earned, and actions turned down.' },
];

/** The pause menu's Sound tab: a mute switch and a slider per bus, kept on this device rather than in the save. */
export function SoundPanel() {
  const [settings, setSettings] = useState<AudioSettings>(() => audio.settings);
  const change = (changes: Partial<AudioSettings>) => {
    audio.configure(changes);
    setSettings(audio.settings);
  };
  const setLevel = (key: Level, percent: number) => {
    const changes: Partial<AudioSettings> = {};
    changes[key] = percent / 100;
    change(changes);
  };
  const preview = (key: Level) => {
    if (key === 'master' || key === 'ui') audio.play('ui.press');
  };
  return (
    <div className="menu__controls">
      <p className="menu__hint">Sound levels stay on this device and are not part of your save.</p>
      <label className="menu__switch">
        <span className="menu__switch-text">
          <strong>Mute all sound</strong>
          <span className="menu__stat-blurb">{settings.muted ? 'On: the game is silent.' : 'Off: sound plays at the levels below.'}</span>
        </span>
        <input type="checkbox" role="switch" className="menu__switch-input" checked={settings.muted} onChange={(event) => change({ muted: event.target.checked })} />
      </label>
      {LEVELS.map(({ key, name, blurb }) => (
        <label className="menu__field menu__stat" key={key}>
          <span className="menu__stat-head">
            <strong>{name}</strong>
            <span className="menu__stat-value">{Math.round(settings[key] * 100)}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(settings[key] * 100)}
            onChange={(event) => setLevel(key, Number(event.target.value))}
            onPointerUp={() => preview(key)}
            onKeyUp={() => preview(key)}
          />
          <span className="menu__stat-blurb">{blurb}</span>
        </label>
      ))}
      <button type="button" className="menu__button" onClick={() => change({ ...DEFAULT_AUDIO_SETTINGS })}>
        Reset to defaults
      </button>
    </div>
  );
}
