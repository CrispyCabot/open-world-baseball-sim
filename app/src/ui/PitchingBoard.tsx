import type { PitchingBoardProps } from './PitchingBoardProps.js';
import { pressHandlers } from './pressHandlers.js';

export function Lights({ label, lit, of }: { label: string; lit: number; of: number }) {
  return (
    <span className="pitching__count">
      <span className="pitching__count-label">{label}</span>
      {Array.from({ length: of }, (_, index) => (
        <span key={index} className={`pitching__light pitching__light--${label.toLowerCase()}${index < lit ? ' pitching__light--on' : ''}`} />
      ))}
    </span>
  );
}

export function PitchingBoard({ hud, board, touch, onPick }: PitchingBoardProps) {
  return (
    <div className="pitching">
      {board ??
        (hud && (
          <div className="pitching__board">
            <div className="pitching__row">
              <Lights label="B" lit={hud.balls} of={3} />
              <Lights label="S" lit={hud.strikes} of={2} />
              <Lights label="O" lit={hud.outs} of={2} />
              <span className="pitching__inning">Inn {hud.inning}</span>
            </div>
            <div className="pitching__line">
              K {hud.strikeouts} · BB {hud.walks} · H {hud.hits} · HR {hud.homeRuns} · P {hud.pitchCount}
            </div>
          </div>
        ))}
      {hud?.onMound && (
        <div className="pitching__picker">
          {hud.pitches.map((pitch) => (
            <button
              type="button"
              key={pitch.key}
              aria-label={pitch.label}
              aria-pressed={pitch.selected}
              className={`pitching__pitch${pitch.selected ? ' pitching__pitch--selected' : ''}`}
              {...pressHandlers(() => onPick(pitch.key))}
            >
              {!touch && <kbd>{pitch.key}</kbd>}
              {touch ? pitch.short : pitch.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
