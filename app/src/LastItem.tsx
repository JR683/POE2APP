import { useState } from 'react';
import ItemCard from './ItemCard';
import { VERDICT_LABEL, loadLastItem } from './itemCheck';
import type { LastItem as Last } from './itemCheck';
import { ageMinutes, describeAge } from './pricesLib';
import { VERDICT_CLASS, loadLastVs } from './itemVsView';
import type { LastVs } from './itemVsView';

export function LastItemBody({ last, onNavigate, vs = null }: { last: Last | null; onNavigate: (id: string) => void; vs?: LastVs | null }) {
  const age = last ? ageMinutes(last.savedAt, Date.now()) : null;
  return (
    <div>
      {last ? (
        <ItemCard name={last.name || last.baseType} rarity={last.rarity === 'unknown' ? 'normal' : last.rarity}>
          <p className="muted">{[last.baseType !== last.name ? last.baseType : '', last.itemLevel ? `item level ${last.itemLevel}` : '', age === null ? '' : describeAge(age)].filter(Boolean).join(', ')}</p>
          <p>
            <span className={`verdict verdict-${last.verdict}`}>{VERDICT_LABEL[last.verdict]}</span> {last.price ? `${last.price}. ` : ''}
            {last.headline}
            {vs && vs.name === last.name && vs.baseType === last.baseType ? (
              <span className="iv-dash"><span className={`verdict ${VERDICT_CLASS[vs.tone]}`}>{vs.label}</span> {vs.headline}</span>
            ) : null}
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
  const [vs] = useState<LastVs | null>(() => loadLastVs());
  return <LastItemBody last={last} onNavigate={onNavigate} vs={vs} />;
}
