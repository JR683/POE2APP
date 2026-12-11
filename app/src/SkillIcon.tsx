// SK1: a skill's picture (24px) before its name and a support's picture (16px) inside its chip, from the app's own saved copy (./icons/items/...).
// No picture (not in the saved set, or it did not load): a skill gets a rounded letter box in its gem colour, a support stays a text-only chip.
import { useState } from 'react';
import { skillFor } from './iconsLib';
import type { IconIndex } from './iconsLib';

export function SkillIcon({ name, index }: { name: string; index: IconIndex | null }) {
  const [broken, setBroken] = useState(false);
  const pick = skillFor(broken ? null : index, name);
  if (pick.kind === 'letter') return <span className={`sk-ico sk-letter gem-${pick.color}`} aria-hidden="true">{pick.letter}</span>;
  return <img className="sk-ico" src={pick.src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />;
}

export function SupportChip({ name, index }: { name: string; index: IconIndex | null }) {
  const [broken, setBroken] = useState(false);
  const pick = skillFor(broken ? null : index, name, true);
  if (pick.kind === 'letter') return <span className="chip">{name}</span>;
  return <span className="chip sup-pic"><img src={pick.src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />{name}</span>;
}
