import { useEffect, useState } from 'react';
import { priceFetch } from './priceSource';
import { ageMinutes, dataFetchedAt, describeAge, freshness, loadPriceIndex, type PriceIndex } from './pricesLib';

export default function PriceStatus() {
  const [index, setIndex] = useState<PriceIndex | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadPriceIndex(priceFetch).then((loaded) => alive && setIndex(loaded));
    return () => {
      alive = false;
    };
  }, []);

  if (index === undefined) return <p>Checking the saved prices...</p>;
  if (index === null) return <p className="price-status">The saved price data could not be read. It may not be hosted yet.</p>;
  if (index.fetchedAt === null || index.league === null) return <p className="price-status">No prices have been saved yet. They are saved once an hour after the app is hosted.</p>;
  const dataAt = dataFetchedAt(index);
  const age = ageMinutes(dataAt, Date.now());
  const state = age === null ? 'stale' : freshness(age);
  const failed = index.files.filter((f) => !f.ok).length;
  return (
    <div className={`price-status price-${state}`}>
      <p>
        League: <strong>{index.league}</strong>
        {index.challengeLeague ? '' : '. No challenge league is running right now, so these are Standard prices.'}
      </p>
      <p>
        Updated {age === null ? 'at an unknown time' : describeAge(age)} ({new Date(dataAt ?? index.fetchedAt).toLocaleString()}).
        {state === 'stale' ? ' More than six hours old: treat these prices with care.' : ''}
      </p>
      <p>{index.files.length - failed} price lists saved{failed > 0 ? `, ${failed} not updated last time` : ''}. Prices come from poe.ninja.</p>
  {index.thin ? <p>Prices for this league are still settling: {index.thinReason || 'few items are listed yet'} Treat Sell and Probably skip hints with care.</p> : null}
    </div>
  );
}
