import { formatMoney } from '@owbs/shared';
import type { StoreAction } from '../game/stores/StoreAction.js';
import type { StoreView } from '../game/stores/StoreView.js';
import { pressHandlers } from './pressHandlers.js';

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

function Button({ label, disabled = false, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <button type="button" className="game__option" disabled={disabled} {...pressHandlers(onPress)}>
      {label}
    </button>
  );
}

/** The Sketchy Shop's counter, the fixer on the home phone and bail at the police station. */
export function CrimeSection({ view, act }: { view: StoreView; act: (action: StoreAction) => void }) {
  const crime = view.crime;
  if (!crime) return null;
  const money = view.money;
  if (crime.screen === 'jail') {
    return (
      <section className="manage__section">
        <h3>Bail</h3>
        <p>You were tased and arrested at {crime.level} star{crime.level === 1 ? '' : 's'}. The police kept everything you had stolen. Bail is a share of the money you had on you.</p>
        <Button label={`Pay ${formatMoney(crime.bail)} bail and walk out`} onPress={() => act({ kind: 'payBail' })} />
      </section>
    );
  }
  if (crime.screen === 'phone') {
    return (
      <section className="manage__section">
        <h3>Call the fixer</h3>
        <p className="manage__hint">For a fee the fixer makes the police forget about you. The more stars, the more of your money it costs, up to all of it at five. Store cash is never counted.</p>
        <Button label={crime.level > 0 ? `Pay ${formatMoney(crime.fee)} to clear ${crime.level} star${crime.level === 1 ? '' : 's'}` : 'Call the fixer'} disabled={!!crime.reason || money < crime.fee} onPress={() => act({ kind: 'callFixer' })} />
        {crime.reason && <p className="manage__reason">{crime.reason}</p>}
      </section>
    );
  }
  return (
    <>
      <section className="manage__section">
        <h3>Sell stolen goods</h3>
        <p className="manage__hint">
          Pays {percent(crime.itemShare)} of the shelf price. Stolen cars sell for {percent(crime.carShare)} of their value: pull up at the door and stop.
        </p>
        {crime.loot.length === 0 && <p>Your pockets are empty.</p>}
        {crime.loot.map((item) => (
          <div key={item.id} className="manage__facility">
            <div className="manage__facility-text">
              <strong>{item.name}</strong>
              <span>
                {item.count} on you, {formatMoney(Math.round(item.offer / item.count))} each
              </span>
            </div>
            <button type="button" className="game__option manage__buy" {...pressHandlers(() => act({ kind: 'sellLoot', id: item.id }))}>
              Sell one
            </button>
          </div>
        ))}
        {crime.loot.length > 0 && <Button label={`Sell everything for ${formatMoney(crime.lootTotal)}`} onPress={() => act({ kind: 'sellAllLoot' })} />}
      </section>
      <section className="manage__section">
        <h3>Gun</h3>
        <p className="manage__hint">Comes out only while the police are after you. A hit knocks an officer down for a while, and three hits put a police car out of action. Every hit adds to your wanted level.</p>
        {crime.gun ? <p>You have one.</p> : <Button label={`Buy for ${formatMoney(crime.gunPrice)}`} disabled={money < crime.gunPrice} onPress={() => act({ kind: 'buyGun' })} />}
        {!crime.gun && money < crime.gunPrice && <p className="manage__reason">Not enough money</p>}
      </section>
    </>
  );
}
