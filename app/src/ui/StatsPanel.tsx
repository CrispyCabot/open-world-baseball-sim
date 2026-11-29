import {
  DEFAULT_PLAYER_STATS,
  DEFAULT_STAT,
  MAX_STAT,
  MAX_THIEVING_LEVEL,
  MIN_STAT,
  MIN_THIEVING_LEVEL,
  STATS,
  STAT_BLURBS,
  STAT_NAMES,
  THIEVING_BLURB,
  loseAfterSeconds,
  policeResponseSeconds,
  thievingProgress,
  type Stat,
} from '@owbs/shared';
import { statNote } from '../game/stats/notes.js';
import type { StatsPanelProps } from './StatsPanelProps.js';

function thievingNote(xp: number): string {
  const { level, start, next } = thievingProgress(xp);
  const response = policeResponseSeconds(level);
  const effect = `Police respond ${response > 0 ? `after ${response} s` : 'at once'} and lose you after ${loseAfterSeconds(level)} s out of sight.`;
  if (next === null) return `Top level. ${effect}`;
  return `${Math.floor(xp - start)} of ${next - start} XP to level ${level + 1}. ${effect}`;
}

/** Every stat with what it does: read-only on the Stats tab, set from a slider in the Sandbox tab. */
export function StatsPanel({ stats, thievingXp, editable, hint, onChange, onThievingChange }: StatsPanelProps) {
  const reset = () => {
    for (const stat of STATS) onChange(stat, DEFAULT_PLAYER_STATS[stat]);
  };
  const thieving = thievingProgress(thievingXp);
  return (
    <div className="menu__controls">
      <p className="menu__hint">
        {hint} {MIN_STAT} to {MAX_STAT}, starting at {DEFAULT_STAT}.
      </p>
      {STATS.map((stat: Stat) => (
        <label className="menu__field menu__stat" key={stat}>
          <span className="menu__stat-head">
            <strong>{STAT_NAMES[stat]}</strong>
            <span className="menu__stat-value">{stats[stat].toFixed(1)}</span>
          </span>
          {editable ? (
            <input type="range" min={MIN_STAT} max={MAX_STAT} step={1} value={stats[stat]} onChange={(event) => onChange(stat, Number(event.target.value))} />
          ) : (
            <span className="menu__stat-bar">
              <span style={{ width: `${((stats[stat] - MIN_STAT) / (MAX_STAT - MIN_STAT)) * 100}%` }} />
            </span>
          )}
          <span className="menu__stat-note">{statNote(stat, stats[stat])}</span>
          <span className="menu__stat-blurb">{STAT_BLURBS[stat]}</span>
        </label>
      ))}
      <label className="menu__field menu__stat">
        <span className="menu__stat-head">
          <strong>Thieving</strong>
          <span className="menu__stat-value">
            Level {thieving.level} of {MAX_THIEVING_LEVEL}
          </span>
        </span>
        {editable ? (
          <input type="range" min={MIN_THIEVING_LEVEL} max={MAX_THIEVING_LEVEL} step={1} value={thieving.level} onChange={(event) => onThievingChange(Number(event.target.value))} />
        ) : (
          <span className="menu__stat-bar">
            <span style={{ width: `${thieving.share * 100}%` }} />
          </span>
        )}
        <span className="menu__stat-note">{thievingNote(thievingXp)}</span>
        <span className="menu__stat-blurb">{THIEVING_BLURB}</span>
      </label>
      {editable && (
        <button type="button" className="menu__button" onClick={reset}>
          Reset baseball stats to {DEFAULT_STAT}
        </button>
      )}
    </div>
  );
}
