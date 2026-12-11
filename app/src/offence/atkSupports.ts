// HIT1: one row for each support gem on a weapon attack (approved mockup HIT-A). Each row says what the support does to the hit:
// counted (with its chips and the hit after it), no hit damage, or not worked out yet, with the reason. Nothing is guessed.
import { classifyStat } from '../gemRulesLib';
import type { GemRule } from '../gemRulesLib';
import { sumSupports } from './supportMaths';
import type { MainUse } from './skillMaths';
import { fxOf } from './supportsView';
import type { Fx } from './supportsView';
import { fmt } from './view';

// HIT5: the tick that counts the aftershock chance of a support (Path of Building does not count it).
export const AFTERSHOCK_TICK = 'count aftershocks';
export interface SupportRow {
  gem: string;
  kind: string;
  sub: string;
  fx: Fx[];
  hit: string;
  tick?: { line: string; on: boolean }; // HIT5
  pob?: boolean; // HIT5: Path of Building does not count this
  off: boolean;
}
export interface SupportRows {
  rows: SupportRow[];
  open: string[]; // the supports with a stat that is not worked out yet (or not in the gem data)
  aftershock: number; // HIT5: the chance of an aftershock from the supports, in percent
  aftershockFrom: string[];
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
export function supportRows(use: MainUse, rules: GemRule[], hitAt: (n: number) => number, aftershockOn = false): SupportRows {
  const types = use.skill?.types ?? [];
  const rows: SupportRow[] = [];
  const open: string[] = [];
  let aftershock = 0;
  const aftershockFrom: string[] = [];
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
      if (r && !r.effect.startsWith('crit') && r.effect !== 'aftershockChance') chips.push(fxOf(r, f.value, 'attack'));
    }
    const bad = s.notCounted.map((n) => ({ text: `${plain(n.stat)}: not worked out yet`, tone: 'nc' }) as Fx);
    if (bad.length) open.push(name);
    const aftFx: Fx[] = [];
    if (s.aftershock > 0) {
      aftershock += s.aftershock;
      aftershockFrom.push(name);
      const chance = String(Number(s.aftershock.toFixed(1)));
      aftFx.push({ text: `${chance}% chance a slam repeats, ${aftershockOn ? 'counted as another full hit' : 'off until ticked'}`, tone: aftershockOn ? 'more' : 'nc' });
    }
    if (chips.length === 0 && bad.length === 0 && aftFx.length === 0) {
      const all = [...u.support.stats.map((x) => x.stat), ...u.support.flags];
      const notes = [
        ...new Set(all.map((x) => classifyStat(rules, x)?.note).filter((x): x is string => !!x)),
      ];
      const why = notes.length === 1 ? ` \u00b7 ${notes[0]}` : '';
      const fx: Fx[] = [{ text: 'no hit damage', tone: 'none' }];
      rows.push({ gem: name, kind: '', sub: sub + why, fx, hit: fmt(hitAt(i + 1), 1), off: false });
      return;
    }
    const counted = chips.length > 0 || (aftFx.length > 0 && aftershockOn);
    rows.push({
      gem: name,
      kind: '',
      sub,
      fx: [...chips, ...aftFx, ...bad],
      hit: counted ? fmt(hitAt(i + 1), 1) : DASH,
      off: !counted,
      ...(aftFx.length ? { tick: { line: AFTERSHOCK_TICK, on: aftershockOn }, pob: true } : {}),
    });
  });
  for (const name of use.missing) {
    const fx: Fx[] = [{ text: 'not in the gem data yet', tone: 'nc' }];
    rows.push({ gem: name, kind: '', sub: 'support', fx, hit: DASH, off: true });
    open.push(name);
  }
  return { rows, open, aftershock, aftershockFrom };
}
