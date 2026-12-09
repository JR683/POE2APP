import { useState } from 'react';
import ItemCard from './ItemCard';
import { VERDICT_LABEL, loadLastItem } from './itemCheck';
import type { LastItem as Last } from './itemCheck';
import { ageMinutes, describeAge } from './pricesLib';

export function LastItemBody({ last, onNavigate }: { last: Last | null; onNavigate: (id: string) => void }) {
  const age = last ? ageMinutes(last.savedAt, Date.now()) : null;
  return (
    <div>
      {last ? (
        <ItemCard name={last.name || last.baseType} rarity={last.rarity === 'unknown' ? 'normal' : last.rarity}>
          <p className="muted">{[last.baseType !== last.name ? last.baseType : '', last.itemLevel ? `item level ${last.itemLevel}` : '', age === null ? '' : describeAge(age)].filter(Boolean).join(', ')}</p>
          <p>
            <span className={`verdict verdict-${last.verdict}`}>{VERDICT_LABEL[last.verdict]}</span> {last.price ? `${last.price}. ` : ''}
            {last.headline}
          </p>
        </ItemCard>
      ) : (
        <p className="soon">Paste an item on the Item Analyzer page to see its price and advice here.</p>
      )}
      <button className="btn" onClick={() => onNavigate('item')}>
        Open Item Analyzer
      </button>
    </div>
  );
}

export default function LastItem({ onNavigate }: { onNavigate: (id: string) => void }) {
  const [last] = useState<Last | null>(() => loadLastItem());
  return <LastItemBody last={last} onNavigate={onNavigate} />;
}
