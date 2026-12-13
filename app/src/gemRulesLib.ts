// O6b: the gem rule registry (data/gems/gem-rules.json). Each rule says what a support stat id does to a hit, for a patch range.
// No imports, so Node scripts (check-gems.mjs) can run this file directly. Shapes match gemDataLib.ts.
export const EFFECTS = ['more', 'inc', 'speedMore', 'speedInc', 'projectiles', 'chains', 'extraArea', 'extraUse', 'critChanceMore', 'critMultiMore', 'critMultiAdd', 'noCrit', 'gainAs', 'empowerPer', 'empowerCap', 'aftershock', 'cooldownInc', 'morePerPower', 'curseRes', 'curseArmour', 'curseCap', 'curseMore', 'dotBase', 'ailmentChance', 'ignore', 'later', 'noDamage', 'penetrate', 'aftershockChance', 'chainMore'] as const;
export type GemEffect = (typeof EFFECTS)[number];
export const CONFIDENCE = ['confirmed', 'community-tested', 'unverified'] as const;
export interface RuleRef { title: string; url: string; accessed: string }
export interface RuleSource { ref: string; claim: string }
export interface RuleVector { name: string; in: { value: number; base: number }; out: number; source: string }
export interface GemRule { id: string; effect: GemEffect; stats: string[]; params?: Record<string, string | number | boolean>; patchFrom: string; patchTo?: string | null; confidence: (typeof CONFIDENCE)[number]; sources?: RuleSource[]; vectors?: RuleVector[]; note?: string }
export interface GemRules { schema: 1; id: string; builtAt: string; refs: Record<string, RuleRef>; sources: RuleSource[]; rules: GemRule[] }
export interface VerifiedEntry { gem: string; fingerprint: string; how: string; checkedAt: string; patch: string }
interface GemLike { id: string; name: string }
interface SupportLike { effect: string; name: string; stats: { stat: string }[]; flags: string[] }
export interface GemsLike { dataPatch: string | null; gems: GemLike[]; supports: SupportLike[]; prints: Record<string, string> }

// What one stat value does to a base number. noCrit and ignore leave it alone (noCrit is read by the calculator, not here).
export function effectMath(effect: GemEffect, value: number, base: number): number {
  if (effect === 'more' || effect === 'inc' || effect === 'speedMore' || effect === 'speedInc' || effect === 'critChanceMore' || effect === 'critMultiMore' || effect === 'chainMore') return base * (1 + value / 100);
  if (effect === 'projectiles' || effect === 'chains' || effect === 'extraUse' || effect === 'critMultiAdd') return base + value;
  if (effect === 'extraArea') return base + 2 * value;
  if (effect === 'gainAs') return (base * value) / 100;
  if (effect === 'empowerPer') return value > 0 ? Math.floor(base / value) : 0;
  if (effect === 'empowerCap') return Math.min(base, value);
  if (effect === 'aftershock') return base + value;
  if (effect === 'cooldownInc') return base / (1 + value / 100);
  if (effect === 'morePerPower') return 1 + (value * base) / 100;
  if (effect === 'curseRes') return base + value;
  if (effect === 'curseArmour') return Math.max(0, base - value);
  if (effect === 'curseCap') return value <= 0 || base <= value ? 1 : 0;
  if (effect === 'curseMore') return base * (1 + value / 100);
  if (effect === 'dotBase') return base + value / 60;
  if (effect === 'ailmentChance') return Math.min(100, base + value);
  return base;
}

// The first three parts of a patch, compared as numbers. Missing parts count as 0.
export function comparePatch(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}
// A rule applies from patchFrom up to (not including) patchTo. With no patch known, only open-ended rules apply.
export function ruleApplies(r: GemRule, patch: string | null): boolean {
  if (patch === null) return !r.patchTo;
  return comparePatch(patch, r.patchFrom) >= 0 && (!r.patchTo || comparePatch(patch, r.patchTo) < 0);
}
export const rulesFor = (data: GemRules, patch: string | null): GemRule[] => data.rules.filter((r) => ruleApplies(r, patch));
export const classifyStat = (rules: GemRule[], stat: string): GemRule | null => rules.find((r) => r.stats.includes(stat)) ?? null;

const PATCH = /^\d+\.\d+\.\d+(\.\d+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function sourceErrors(list: unknown, refs: Record<string, unknown>, where: string): string[] {
  if (!Array.isArray(list) || list.length === 0) return [where + ': sources must be a non-empty list'];
  return list.flatMap((s, i) => (isObj(s) && typeof s.ref === 'string' && refs[s.ref] && typeof s.claim === 'string' && s.claim ? [] : [where + ': source ' + i + ' needs a known ref and a claim']));
}
// Every problem with a gem-rules.json, or an empty list when it is fine.
export function checkGemRules(raw: unknown): string[] {
  if (!isObj(raw)) return ['not an object'];
  const e: string[] = [];
  if (raw.schema !== 1) e.push('schema must be 1');
  if (typeof raw.id !== 'string' || !raw.id) e.push('id is missing');
  if (typeof raw.builtAt !== 'string' || !DATE.test(raw.builtAt)) e.push('builtAt must be YYYY-MM-DD');
  const refs = isObj(raw.refs) ? raw.refs : {};
  if (!isObj(raw.refs) || Object.keys(refs).length === 0) e.push('refs must be a non-empty object');
  for (const [k, r] of Object.entries(refs)) {
    if (!isObj(r) || typeof r.title !== 'string' || !r.title || typeof r.url !== 'string' || !r.url.startsWith('https://') || typeof r.accessed !== 'string' || !DATE.test(r.accessed)) e.push('ref ' + k + ' needs a title, an https url and an accessed date');
  }
  e.push(...sourceErrors(raw.sources, refs, 'file'));
  if (!Array.isArray(raw.rules) || raw.rules.length === 0) return [...e, 'rules must be a non-empty list'];
  const ids = new Set<string>();
  const owner = new Map<string, GemRule[]>();
  raw.rules.forEach((r: unknown, i: number) => {
    if (!isObj(r)) return void e.push('rule ' + i + ' is not an object');
    const w = 'rule ' + (typeof r.id === 'string' && r.id ? r.id : String(i));
    if (typeof r.id !== 'string' || !/^[a-z]+\.[a-z0-9_]+$/.test(r.id)) e.push(w + ': id must look like group.name');
    else if (ids.has(r.id)) e.push(w + ': id is used twice');
    else ids.add(r.id);
    if (!EFFECTS.includes(r.effect as GemEffect)) e.push(w + ': unknown effect ' + String(r.effect));
    if (!Array.isArray(r.stats) || r.stats.length === 0 || r.stats.some((s) => typeof s !== 'string' || !s)) e.push(w + ': stats must be a non-empty list of stat ids');
    if (typeof r.patchFrom !== 'string' || !PATCH.test(r.patchFrom)) e.push(w + ': patchFrom must be a patch like 0.1.0');
    if (r.patchTo !== undefined && r.patchTo !== null && (typeof r.patchTo !== 'string' || !PATCH.test(r.patchTo) || (typeof r.patchFrom === 'string' && comparePatch(r.patchTo, r.patchFrom) <= 0))) e.push(w + ': patchTo must be a later patch or null');
    if (!CONFIDENCE.includes(r.confidence as GemRule['confidence'])) e.push(w + ': confidence must be confirmed, community-tested or unverified');
    if (r.sources !== undefined) e.push(...sourceErrors(r.sources, refs, w));
    if (r.params !== undefined && (!isObj(r.params) || Object.values(r.params).some((v) => !['string', 'number', 'boolean'].includes(typeof v)))) e.push(w + ': params must be plain values');
    if (r.vectors !== undefined && !Array.isArray(r.vectors)) e.push(w + ': vectors must be a list');
    for (const v of Array.isArray(r.vectors) ? r.vectors : []) {
      if (!isObj(v) || typeof v.name !== 'string' || !isObj(v.in) || typeof v.in.value !== 'number' || typeof v.in.base !== 'number' || typeof v.out !== 'number' || typeof v.source !== 'string') e.push(w + ': a vector needs name, in.value, in.base, out and source');
      else if (EFFECTS.includes(r.effect as GemEffect) && Math.abs(effectMath(r.effect as GemEffect, v.in.value, v.in.base) - v.out) > 1e-9) e.push(w + ': vector ' + v.name + ' gives ' + effectMath(r.effect as GemEffect, v.in.value, v.in.base) + ', not ' + v.out);
    }
    if (Array.isArray(r.stats) && typeof r.patchFrom === 'string') {
      for (const s of r.stats) {
        const others = owner.get(s) ?? [];
        if (others.some((o) => ruleApplies(o, r.patchFrom as string) || ruleApplies(r as unknown as GemRule, o.patchFrom))) e.push(w + ': stat ' + s + ' is already in a rule for the same patches');
        owner.set(s, [...others, r as unknown as GemRule]);
      }
    }
  });
  return e;
}

// How much of each support the rules understand: counted (at least one stat counted, none unknown), partial, none (nothing counted), or noDamage (every stat ignored).
export interface Coverage { counted: string[]; partial: string[]; none: string[]; noDamage: string[]; unknown: { stat: string; supports: number }[] }
export function coverage(gems: GemsLike, rules: GemRule[]): Coverage {
  const c: Coverage = { counted: [], partial: [], none: [], noDamage: [], unknown: [] };
  const miss = new Map<string, number>();
  for (const s of gems.supports) {
    const names = [...new Set([...s.stats.map((x) => x.stat), ...s.flags])];
    let counted = 0;
    let unknown = 0;
    for (const n of names) {
      const r = classifyStat(rules, n);
      if (!r) {
        unknown++;
        miss.set(n, (miss.get(n) ?? 0) + 1);
      } else if (r.effect === 'later') unknown++; // HIT4: known, not worked out yet
      else if (r.effect !== 'ignore') counted++;
    }
    const list = counted > 0 ? (unknown > 0 ? c.partial : c.counted) : unknown > 0 || names.length === 0 ? c.none : c.noDamage;
    list.push(s.name);
  }
  c.unknown = [...miss].map(([stat, supports]) => ({ stat, supports })).sort((a, b) => b.supports - a.supports || a.stat.localeCompare(b.stat));
  return c;
}
// Rule stat ids that no support uses any more (renamed or removed by a game patch).
export function vanishedStats(gems: GemsLike, rules: GemRule[], skillStats: string[] = []): string[] {
  const seen = new Set([...skillStats, ...gems.supports.flatMap((s) => [...s.stats.map((x) => x.stat), ...s.flags])]);
  // RULES10: a stat kept only in rules that end at a later patch (patchTo) is for older gem data, not vanished. The 1.0 gem data is still stamped 0.5.5.10.
  const kept = (s: string): boolean => rules.filter((r) => r.stats.includes(s)).every((r) => !!r.patchTo);
  return [...new Set(rules.flatMap((r) => r.stats))].filter((s) => !seen.has(s) && !kept(s)).sort();
}
// The gem check ledger: checked (fingerprint still matches), changed (the gem changed since it was checked) or gone.
export type LedgerState = 'checked' | 'changed' | 'gone';
export const ledgerState = (e: VerifiedEntry, gems: GemsLike): LedgerState => (!(e.gem in gems.prints) ? 'gone' : gems.prints[e.gem] === e.fingerprint ? 'checked' : 'changed');
export function parseVerified(raw: unknown): VerifiedEntry[] | null {
  if (!isObj(raw) || raw.schema !== 1 || !Array.isArray(raw.entries)) return null;
  return raw.entries.filter((x): x is VerifiedEntry => isObj(x) && typeof x.gem === 'string' && typeof x.fingerprint === 'string' && typeof x.how === 'string' && typeof x.checkedAt === 'string' && typeof x.patch === 'string');
}
