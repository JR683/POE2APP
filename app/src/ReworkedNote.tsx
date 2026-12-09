import { useEffect, useState } from 'react';
import { loadReworked, reworkedHit, reworkedText } from './reworkedLib';
import type { ReworkedHit, ReworkedList } from './reworkedLib';
import type { ParsedItem } from './itemParser';

export function ReworkedBody({ hit }: { hit: ReworkedHit }) {
  const t = reworkedText(hit);
  return (
    <p className="item-note" role="status">
      <strong>{t.lead}</strong> {t.rest}
    </p>
  );
}

// Amber note above the advice for a unique that the patch notes list as reworked. Nothing is shown when the list is missing.
export default function ReworkedNote({ item }: { item: ParsedItem }) {
  const [list, setList] = useState<ReworkedList | null>(null);
  const unique = item.rarity === 'unique';
  useEffect(() => {
    let alive = true;
    if (unique) loadReworked().then((l) => alive && setList(l));
    return () => {
      alive = false;
    };
  }, [unique]);
  const hit = unique ? reworkedHit(list, item.name) : null;
  return hit ? <ReworkedBody hit={hit} /> : null;
}
