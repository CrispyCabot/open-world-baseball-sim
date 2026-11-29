import { formatMoney } from '@owbs/shared';
import type { ManagementPanelProps } from './ManagementPanelProps.js';
import { pressHandlers } from './pressHandlers.js';

const STATUS_LABELS = { built: 'Built', current: 'Current', next: 'Next', later: 'Later' } as const;

export function ManagementPanel({ view, note, onAction, onClose }: ManagementPanelProps) {
  const next = view.tiers.find((tier) => tier.status === 'next') ?? null;
  return (
    <div className="game__panel">
      <div className="game__card menu manage" role="dialog" aria-label="Ballpark management">
        <div className="menu__row">
          <h2 className="menu__title">Ballpark management</h2>
          <button type="button" className="menu__link" {...pressHandlers(onClose)}>
            Close
          </button>
        </div>
        <p className="manage__summary">
          {view.tierName} park. You have {formatMoney(view.money)}.
        </p>
        {note && <p className="menu__notice">{note}</p>}

        <section className="manage__section">
          <h3>Upgrade ballpark</h3>
          <ol className="manage__ladder">
            {view.tiers.map((tier) => (
              <li key={tier.id} className={`manage__tier manage__tier--${tier.status}`}>
                <span className="manage__tier-name">{tier.name}</span>
                <span className="manage__tag">{tier.status === 'next' || tier.status === 'later' ? formatMoney(tier.price) : STATUS_LABELS[tier.status]}</span>
              </li>
            ))}
          </ol>
          {next ? (
            <div className="manage__next">
              <p>{next.blurb}</p>
              {next.plots.length > 0 && (
                <ul className="manage__plots">
                  {next.plots.map((plot) => (
                    <li key={plot.id} className={plot.owned ? 'manage__plot--owned' : ''}>
                      <strong>{plot.name}</strong> {plot.owned ? 'owned' : `${formatMoney(plot.price)}, ${plot.where}`}
                      {plot.sellFirst.length > 0 && `. Sell ${plot.sellFirst.join(', ')} first`}
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className="game__option" disabled={!next.canBuy} {...pressHandlers(() => onAction({ kind: 'upgrade' }))}>
                Upgrade to {next.name} for {formatMoney(next.price)}
              </button>
              {next.reason && <p className="manage__reason">{next.reason}</p>}
            </div>
          ) : (
            <p>Your ballpark is at the top tier.</p>
          )}
        </section>

        <section className="manage__section">
          <h3>Facilities</h3>
          {view.facilities.map((facility) => (
            <div key={facility.id} className="manage__facility">
              <div className="manage__facility-text">
                <strong>{facility.name}</strong>
                <span>{facility.blurb}</span>
                {facility.reason && !facility.owned && <span className="manage__reason">{facility.reason}</span>}
              </div>
              {facility.owned ? (
                <span className="manage__tag">Owned</span>
              ) : (
                <button
                  type="button"
                  className="game__option manage__buy"
                  disabled={!facility.canBuy}
                  {...pressHandlers(() => onAction({ kind: 'facility', facility: facility.id }))}
                >
                  {formatMoney(facility.price)}
                </button>
              )}
            </div>
          ))}
          {view.lightsOwned && (
            <p className="manage__hint">
              The lights are {view.lightsOn ? 'on' : 'off'}. Flip them at the switch box just past the backstop on the first base side.
              {view.autoLights ? ' Auto lights is on: they also switch on at dusk and off at dawn.' : ''}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
