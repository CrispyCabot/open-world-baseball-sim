import type { SandboxPanelProps } from './SandboxPanelProps.js';
import { StatsPanel } from './StatsPanel.js';
import { TimeAccelerator } from './TimeAccelerator.js';

/** The pause menu's Sandbox tab, shown only in a mode with `sandboxSettings`; each setting is its own section. */
export function SandboxPanel({ stats, onStatChange, clock }: SandboxPanelProps) {
  return (
    <div className="menu__sections">
      <section className="menu__section">
        <h3 className="menu__section-title">Stats</h3>
        <StatsPanel stats={stats} editable hint="Set a stat to try it out; training still raises it from there." onChange={onStatChange} />
      </section>
      <section className="menu__section">
        <h3 className="menu__section-title">Time accelerator</h3>
        <TimeAccelerator clock={clock} />
      </section>
    </div>
  );
}
