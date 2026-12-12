// G2a: the numbers for the Skill & Supports compare (approved mockups GEMS-G-B, compare setups, and GEMS-G-C, the One enemy and Pack columns).
// Every setup goes through the same use model as the Offence tab (evaluate in useModel.ts), gems only: no passive tree, gear or enemy yet.
// Pure: gem data in, display rows out. G2b draws them in the Build Planner card.
import type { GemSet } from './gemLoader';
import { supportsFor } from './gemLibrary';
import type { SupportUse } from './supportMaths';
import { DEFAULT_PACK, evaluate } from './useModel';
import type { Assumptions, UseResult } from './useModel';
import { fmt } from './view';

export interface SetupIn { label?: string; skill: string; level: number; supports: string[]; supportLevel?: number }
export type SetupStatus = 'ok' | 'no-gem-data' | 'not-found' | 'attack';
export interface SetupRun { status: SetupStatus; result: UseResult | null; missing: string[]; notFitting: string[] }
export interface CompareRow { label: string; value: string }
export interface SetupView { label: string; skill: string; level: number; supports: string[]; status: SetupStatus; rows: CompareRow[]; one: number | null; pack: number | null; change: string; note: string }
export interface CompareView { setups: SetupView[]; assumes: string }
export interface SupportGain { name: string; fits: boolean; why: string; does: string; one: string; pack: string; oneDelta: number | null; packDelta: number | null }

const NONE = '\u2014';
const MINUS = '\u2212';
const A0: Assumptions = { pack: DEFAULT_PACK, allProjectilesHit: false };
const num = (n: number): string => fmt(n, n >= 100 ? 0 : 1);
const count = (n: number): string => fmt(n, Number.isInteger(n) ? 0 : 1);

// A change in whole percent, as the mock shows it: +100%, \u221233%, no change. Null when there is nothing to compare against.
export function delta(now: number, before: number): number | null {
  return before > 0 && Number.isFinite(now) ? Math.round((now / before - 1) * 100) : null;
}
export function deltaText(d: number | null): string {
  if (d === null) return NONE;
  if (d === 0) return 'no change';
  return d > 0 ? `+${d}%` : `${MINUS}${-d}%`;
}

// One setup through the use model: the skill and supports are found by name in the gem data. Attacks need a weapon, so they wait.
export function runSetup(set: GemSet | null | undefined, s: SetupIn, a: Assumptions = A0): SetupRun {
  const out: SetupRun = { status: 'no-gem-data', result: null, missing: [], notFitting: [] };
  if (!set?.gems || !set.skills) return out;
  const data = set.skills;
  const gem = set.gems.gems.find((g) => !g.support && g.name === s.skill);
  const skill = (gem && data.skills.find((x) => x.effect === gem.effect)) || data.skills.find((x) => x.name === s.skill);
  if (!skill) return { ...out, status: 'not-found', missing: [s.skill] };
  const supports: SupportUse[] = [];
  for (const name of s.supports) {
    const sg = set.gems.gems.find((g) => g.support && g.name === name);
    const support = set.gems.supports.find((x) => (sg ? x.effect === sg.effect : x.name === name));
    if (support) supports.push({ support, level: s.supportLevel ?? 1 });
    else out.missing.push(name);
  }
  if (skill.types.includes('Attack')) return { ...out, status: 'attack' };
  const result = evaluate({ skill, level: s.level, supports }, a, set.rules);
  return { ...out, status: 'ok', result, notFitting: result.notFitting };
}

const WAIT: Record<Exclude<SetupStatus, 'ok'>, string> = {
  'no-gem-data': 'The gem data is not here yet.',
  'not-found': 'This skill is not in the gem data.',
  attack: 'Attacks need your weapon: compare them on the Offence tab for now.',
};

// GEMS-G-B: two or three setups side by side, each against the first. The first is your setup.
export function compareSetups(set: GemSet | null | undefined, list: SetupIn[], a: Assumptions = A0): CompareView {
  const runs = list.map((s) => runSetup(set, s, a));
  const base = runs[0]?.result ?? null;
  const setups = list.map((s, i): SetupView => {
    const r = runs[i];
    const head = { label: s.label || (i === 0 ? 'Your setup' : `Setup ${i + 1}`), skill: s.skill, level: s.level, supports: s.supports, status: r.status };
    const left = [r.missing.length ? `Not in the gem data: ${r.missing.join(', ')}.` : '', r.notFitting.length ? `Does not fit, so not counted: ${r.notFitting.join(', ')}.` : ''].filter(Boolean).join(' ');
    if (!r.result) return { ...head, rows: [], one: null, pack: null, change: '', note: [WAIT[r.status as Exclude<SetupStatus, 'ok'>], left].filter(Boolean).join(' ') };
    const x = r.result;
    const rows: CompareRow[] = [
      { label: 'Hit', value: fmt(x.perHit, 1) },
      { label: 'Hits per use', value: `${count(x.hitsPerUse.one)} / ${count(x.hitsPerUse.pack)}` },
      { label: 'Uses a second', value: fmt(x.usesPerSecond, 2) },
      { label: 'Damage a second, one enemy', value: fmt(x.perSecond.one, 1) },
      { label: 'Damage a second, pack', value: num(x.perSecond.pack) },
    ];
    const change = i > 0 && base
      ? `On one enemy ${fmt(x.perSecond.one, 1)} against ${fmt(base.perSecond.one, 1)}: ${deltaText(delta(x.perSecond.one, base.perSecond.one))}. On a pack ${num(x.perSecond.pack)} against ${num(base.perSecond.pack)}: ${deltaText(delta(x.perSecond.pack, base.perSecond.pack))}.`
      : '';
    return { ...head, rows, one: x.perSecond.one, pack: x.perSecond.pack, change, note: left };
  });
  return { setups, assumes: `Assumes: pack = ${a.pack} enemies in every area. All numbers use gems only; passive tree and gear join later.` };
}

// GEMS-G-C: every support for a skill (fits first, from G1a), with what adding it to the setup changes on one enemy and on a pack.
export function supportGains(set: GemSet | null | undefined, skill: string, level: number, have: string[] = [], a: Assumptions = A0): SupportGain[] {
  const before = runSetup(set, { skill, level, supports: have }, a).result;
  return supportsFor(set, skill).map((f) => {
    const row = { name: f.name, fits: f.fits, why: f.why, does: f.does };
    const after = before && f.fits && !have.includes(f.name) ? runSetup(set, { skill, level, supports: [...have, f.name] }, a).result : null;
    const oneDelta = after && before ? delta(after.perSecond.one, before.perSecond.one) : null;
    const packDelta = after && before ? delta(after.perSecond.pack, before.perSecond.pack) : null;
    return { ...row, one: deltaText(oneDelta), pack: deltaText(packDelta), oneDelta, packDelta };
  });
}
