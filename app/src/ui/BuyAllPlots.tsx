import { formatMoney } from '@owbs/shared';
import { useState } from 'react';
import type { BuyAllPlotsProps } from './BuyAllPlotsProps.js';

/** Buys every ballpark plot still for sale in one go, so Sandbox needn't walk to each sale sign. */
export function BuyAllPlots({ sale, onBuy }: BuyAllPlotsProps) {
  const [current, setCurrent] = useState(sale);
  const [note, setNote] = useState('');
  const buy = () => {
    setNote(onBuy());
    setCurrent(sale());
  };
  return (
    <div className="menu__controls">
      <p className="menu__hint">
        {current.count === 0
          ? 'You own every plot around the ballpark.'
          : `${current.count} ${current.count === 1 ? 'plot is' : 'plots are'} still for sale around the ballpark, ${formatMoney(current.total)} in all.`}
        {current.reason && current.count > 0 ? ` ${current.reason}.` : ''}
      </p>
      <button type="button" className="menu__button menu__button--primary" disabled={current.reason !== ''} onClick={buy}>
        Buy all plots
      </button>
      {note && <p className="menu__hint">{note}</p>}
    </div>
  );
}
