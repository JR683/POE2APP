import { useEffect, useState } from 'react';
import { VERDICT_LABEL, adviceFor, loadPriceData, needKind, priceLookup, saveLastItem } from './itemCheck';
import type { Advice, PriceResult } from './itemCheck';
import type { ParsedItem } from './itemParser';
import { describeAge } from './pricesLib';
import { usePricesVersion } from './PriceSync';
import ReworkedNote from './ReworkedNote';

export function AdviceView({ item, price, advice }: { item: ParsedItem; price: PriceResult; advice: Advice }) {
  return (
    <div className="advice">
      <h4 className="item-group">Price and advice</h4>
      {price.status === 'priced' ? (
        <ul className="item-mods">
          {price.matches.map((m, i) => (
            <li key={i} className="item-mod">
              <span>{m.variant ? `${m.name} (${m.variant})` : m.name}</span>
              <span>{m.text}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p>
        <span className={`verdict verdict-${advice.verdict}`}>{VERDICT_LABEL[advice.verdict]}</span> {advice.headline}
      </p>
      <ul className="advice-reasons">
        {advice.reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {price.ageMin !== null ? <p className="item-hint">Prices saved {describeAge(price.ageMin)} from poe.ninja: market averages, not a promise.</p> : null}
      {item.rarity === 'rare' || item.rarity === 'unique' ? (
        <p className="item-hint">
          <a href="https://www.pathofexile.com/trade2" target="_blank" rel="noopener noreferrer">
            Open the official trade site
          </a>{' '}
          in a new tab.
        </p>
      ) : null}
    </div>
  );
}

export default function ItemAdvice({ item }: { item: ParsedItem }) {
  const [view, setView] = useState<{ price: PriceResult; advice: Advice } | null>(null);
  const version = usePricesVersion();
  useEffect(() => {
    let alive = true;
    setView(null);
    const need = needKind(item);
    (need ? loadPriceData(need) : Promise.resolve(null)).then((data) => {
      if (!alive) return;
      const price = priceLookup(item, data);
      const advice = adviceFor(item, price, data);
      saveLastItem(item, price, advice);
      setView({ price, advice });
    });
    return () => {
      alive = false;
    };
  }, [item, version]);
  return (
    <>
      <ReworkedNote item={item} />
      {view ? <AdviceView item={item} price={view.price} advice={view.advice} /> : <p className="item-hint">Checking the saved prices...</p>}
    </>
  );
}
