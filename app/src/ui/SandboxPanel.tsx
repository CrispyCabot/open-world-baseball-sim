import { useState } from 'react';
import { BuyAllPlots } from './BuyAllPlots.js';
import { DayNightSetting } from './DayNightSetting.js';
import { MomentumSetting } from './MomentumSetting.js';
import type { SandboxPanelProps } from './SandboxPanelProps.js';
import { StatsPanel } from './StatsPanel.js';
import { TimeAccelerator } from './TimeAccelerator.js';

/** The pause menu's Sandbox tab, shown only in a mode with `sandboxSettings`; each setting is its own section. */
export function SandboxPanel({ stats, thievingXp, onStatChange, onThievingChange, clock, onAutomaticTimeChange, plotSale, onBuyAllPlots, momentum, onMomentumChange }: SandboxPanelProps) {
  const [automatic, setAutomatic] = useState(clock.automatic);
  const changeAutomatic = (on: boolean) => {
    if (onAutomaticTimeChange(on)) setAutomatic(clock.automatic);
  };
  return (
    <div className="menu__sections">
      <section className="menu__section">
        <h3 className="menu__section-title">Stats</h3>
        <StatsPanel stats={stats} thievingXp={thievingXp} editable hint="Set a stat to try it out; training and crime still raise it from there." onChange={onStatChange} onThievingChange={onThievingChange} />
      </section>
      <section className="menu__section">
        <h3 className="menu__section-title">Day and night</h3>
        <DayNightSetting automatic={automatic} onChange={changeAutomatic} />
      </section>
      <section className="menu__section">
        <h3 className="menu__section-title">Time accelerator</h3>
        <TimeAccelerator clock={clock} automatic={automatic} />
      </section>
      <section className="menu__section">
        <h3 className="menu__section-title">Ballpark plots</h3>
        <BuyAllPlots sale={plotSale} onBuy={onBuyAllPlots} />
      </section>
      <section className="menu__section">
        <h3 className="menu__section-title">Team momentum</h3>
        <MomentumSetting momentum={momentum} onChange={onMomentumChange} />
      </section>
    </div>
  );
}
