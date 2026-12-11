// HIT1: one row for each support gem on a weapon attack (approved mockup HIT-A). Each row says what the support does to the hit:
// counted (with its chips and the hit after it), no hit damage, or not worked out yet, with the reason. Nothing is guessed.
import { classifyStat } from '../gemRulesLib';
import type { GemRule } from '../gemRulesLib';
import { sumSupports } from './supportMaths';
import type { MainUse } from './skillMaths';
import { fxOf } from './supportsView';
import type { Fx } from './supportsView';
import { fmt } from './view';

export interface SupportRow {
  gem: string;
  kind: string;
  sub: string;
  fx: Fx[];
  hit: string;
  off: boolean;
}
export interface SupportRows {
  rows: SupportRow[];
  open: string[]; // the supports with a stat that is not worked out yet (or not in the gem data)
}

const DASH = '\u2014';
const NAMES: Record<string, string> = {
  support_fissure_on_landing_create_X_fissures_on_impact: 'fissures on landing',
  'slam_aftershock_chance_%': 'aftershock chance',
};
const plain = (stat: string): string => {
  return (
    NAMES[stat] ??
    stat
      .replace(/^support_/, '')
      .replace(/_\+?%?(_final)?$/, '')
      .replace(/_/g, ' ')
      .slice(0, 40)
  );
};

// hitAt(n): the average hit with the first n supports. rules: the gem rules of the patch.
export function supportRows(use: MainUse, rules: GemRule[], hitAt: (n: number) => number): SupportRows {
  const types = use.skill?.types ?? [];
  const rows: SupportRow[] = [];
  const open: string[] = [];
  use.supports.forEach((u, i) => {
    const name = u.support.name;
    const sub = `support, level ${u.level}`;
    const s = sumSupports([u], types, 'attack', rules);
    if (s.notFitting.length) {
      const fx: Fx[] = [{ text: 'does not fit this skill', tone: 'nc' }];
      rows.push({ gem: name, kind: '', sub, fx, hit: DASH, off: true });
      return;
    }
    const chips: Fx[] = [];
    for (const f of s.factors) {
      const r = rules.find((x) => x.id === f.ruleId);
      if (r && !r.effect.startsWith('crit')) chips.push(fxOf(r, f.value, 'attack'));
    }
    const bad = s.notCounted.map((n) => ({ text: `${plain(n.stat)}: not worked out yet`, tone: 'nc' }) as Fx);
    if (bad.length) open.push(name);
    if (chips.length === 0 && bad.length === 0) {
      const all = [...u.support.stats.map((x) => x.stat), ...u.support.flags];
      const notes = [
        ...new Set(all.map((x) => classifyStat(rules, x)?.note).filter((x): x is string => !!x)),
      ];
      const why = notes.length === 1 ? ` \u00b7 ${notes[0]}` : '';
      const fx: Fx[] = [{ text: 'no hit damage', tone: 'none' }];
      rows.push({ gem: name, kind: '', sub: sub + why, fx, hit: fmt(hitAt(i + 1), 1), off: false });
      return;
    }
    const counted = chips.length > 0;
    rows.push({
      gem: name,
      kind: '',
      sub,
      fx: [...chips, ...bad],
      hit: counted ? fmt(hitAt(i + 1), 1) : DASH,
      off: !counted,
    });
  });
  for (const name of use.missing) {
    const fx: Fx[] = [{ text: 'not in the gem data yet', tone: 'nc' }];
    rows.push({ gem: name, kind: '', sub: 'support', fx, hit: DASH, off: true });
    open.push(name);
  }
  return { rows, open };
}
