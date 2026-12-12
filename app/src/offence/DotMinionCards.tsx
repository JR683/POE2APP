// DX6b: the damage extension cards that follow Your other skills: Damage over time (DotCard), then the Minion card (MinionCard).
// The Offence tab draws this where it drew the Damage over time card, so the tab itself needs one import line changed.
import type { ComponentProps } from 'react';
import DotCard from './DotCard';
import MinionCard from './MinionCard';

export default function DotMinionCards(p: ComponentProps<typeof DotCard>) {
  return (
    <>
      <DotCard {...p} />
      <MinionCard offence={p.offence} set={p.set} />
    </>
  );
}
