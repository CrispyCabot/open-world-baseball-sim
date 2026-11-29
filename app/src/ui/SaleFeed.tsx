import { formatMoney } from '@owbs/shared';
import { useEffect, useState } from 'react';
import type { StoreSale } from '../game/stores/StoreSale.js';
import type { SaleFeedEntry } from './SaleFeedEntry.js';
import type { SaleFeedProps } from './SaleFeedProps.js';

const FLUSH_MS = 400;
const LIFE_MS = 4000;
/** A store's new sales join its line while the line is younger than this, so sped-up time stays one line a store. */
const MERGE_MS = 1500;
const MAX_SHOWN = 4;

function merge(entries: readonly SaleFeedEntry[], pending: readonly StoreSale[], now: number, next: () => number): SaleFeedEntry[] {
  const live = entries.filter((entry) => now - entry.at < LIFE_MS).map((entry) => ({ ...entry }));
  for (const sale of pending) {
    const line = live.find((entry) => entry.storeId === sale.storeId && now - entry.at < MERGE_MS);
    if (line) {
      line.count++;
      line.amount += sale.amount;
      if (line.item !== sale.item) line.item = null;
      line.at = now;
      live.splice(live.indexOf(line), 1);
      live.push(line);
    } else live.push({ key: next(), storeId: sale.storeId, store: sale.store, item: sale.item, count: 1, amount: sale.amount, at: now });
  }
  return live.slice(-MAX_SHOWN);
}

function text(entry: SaleFeedEntry): string {
  if (entry.item === null) return `${entry.count} items`;
  return entry.count > 1 ? `${entry.item} x${entry.count}` : entry.item;
}

/** Owned stores' sales as short lines in the bottom-left corner, gathered a few times a second and gone after a few seconds. */
export function SaleFeed({ listen }: SaleFeedProps) {
  const [entries, setEntries] = useState<SaleFeedEntry[]>([]);
  useEffect(() => {
    let pending: StoreSale[] = [];
    let counter = 0;
    let shown: SaleFeedEntry[] = [];
    const stop = listen((sale) => {
      pending.push(sale);
    });
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (!pending.length && !shown.some((entry) => now - entry.at >= LIFE_MS)) return;
      shown = merge(shown, pending, now, () => ++counter);
      pending = [];
      setEntries(shown);
    }, FLUSH_MS);
    return () => {
      stop();
      window.clearInterval(timer);
    };
  }, [listen]);
  if (!entries.length) return null;
  return (
    <ul className="sale-feed" aria-live="polite" aria-label="Store sales">
      {entries.map((entry) => (
        <li key={entry.key} className="sale-feed__item">
          <span className="sale-feed__store">{entry.store}</span>
          <span className="sale-feed__what">{text(entry)}</span>
          <span className="sale-feed__amount">+{formatMoney(entry.amount)}</span>
        </li>
      ))}
    </ul>
  );
}
