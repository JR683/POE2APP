import type { ReactNode } from 'react';

export type Rarity = 'normal' | 'magic' | 'rare' | 'unique' | 'gem' | 'currency';

// An item card styled like an in-game tooltip, with the rarity colour on the title. Used by later pastes.
export default function ItemCard({ name, rarity, children }: { name: string; rarity: Rarity; children?: ReactNode }) {
  return (
    <div className={`item-card rarity-${rarity}`}>
      <div className="item-card-title">{name}</div>
      <div className="item-card-body">{children}</div>
    </div>
  );
}
