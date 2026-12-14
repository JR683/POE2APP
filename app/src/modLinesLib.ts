// O7a: passive tree and gear text lines become damage mods, through a data table of line templates (data/gems/mod-lines.json).
// New game wording is a data edit, not a code edit. A line is counted, needs a condition (off until ticked), understood but not
// in the maths yet (later), not about the hit (other), or unknown. Unknown lines are always listed, never silently dropped. Pure.
import { HIT_TYPES } from './offence/supportMaths';
import type { HitType, SkillKind } from './offence/supportMaths';

export type ModKind = 'inc' | 'more' | 'speed' | 'added' | 'later' | 'crit' | 'critBonus' | 'pen' | 'gain' | 'level' | 'critAdd' | 'acc' | 'accInc'; // H4: acc = +# to Accuracy Rating, accInc = increased Accuracy; // HIT3: crit = increased crit chance; H1-1: pen, gain; H1-2: level = gem levels
export type LineStatus = 'counted' | 'condition' | 'later' | 'other' | 'unknown';
export interface ModTemplate { id: string; line: string; kind: ModKind; types?: string; use?: SkillKind; needs?: string; local?: boolean; why?: string; cond?: string; from?: string } // H1-1: from = the types a gain is taken from
export interface CountWord { words: string; times: number }
export interface ModTable { schema: 1; about?: string; conditions: string[]; scaling: string[]; other: string[]; damageWords: string[]; templates: ModTemplate[]; notDamage?: string[]; defence?: string[]; counted?: CountWord[] }
export interface LineMod { id: string; kind: Exclude<ModKind, 'later'>; value: number; max?: number; types: HitType[]; use?: SkillKind; needs?: string; from?: HitType[] }
export interface LineResult { line: string; status: LineStatus; mod?: LineMod; condition?: string; why?: string }

export const MOD_LINES_FILE = 'gems/mod-lines.json';
const KINDS: ModKind[] = ['inc', 'more', 'speed', 'added', 'later', 'crit', 'critBonus', 'pen', 'gain', 'level', 'critAdd', 'acc', 'accInc']; // H2-2: critAdd = +% to Critical Damage Bonus
const NUM = '([0-9]+(?:\\.[0-9]+)?)';
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === 'string');

// A saved mod-lines.json, checked. Returns null when it is not one; templates with a broken shape are dropped.
export function parseModTable(raw: unknown): ModTable | null {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!o || o.schema !== 1 || !Array.isArray(o.templates)) return null;
  if (!strings(o.conditions) || !strings(o.scaling) || !strings(o.other) || !strings(o.damageWords)) return null;
  const templates = (o.templates as ModTemplate[]).filter((t) => !!t && typeof t.id === 'string' && typeof t.line === 'string' && t.line.includes('#') && KINDS.includes(t.kind));
  const counted = (Array.isArray(o.counted) ? (o.counted as CountWord[]) : []).filter((c) => !!c && typeof c.words === 'string' && Number.isFinite(c.times) && c.times > 0);
    return { schema: 1, conditions: o.conditions, scaling: o.scaling, other: o.other, damageWords: o.damageWords, templates, ...(strings(o.notDamage) ? { notDamage: o.notDamage } : {}), ...(strings(o.defence) ? { defence: o.defence } : {}), ...(counted.length ? { counted } : {}) };
}

// GGG markup ([Spell|Spell]), PoB roll ranges (21(15-25)%) and extra spaces are removed before matching.
export function cleanLine(s: string): string {
  return s.replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2').replace(/\[|\]/g, '').replace(/\(\d+(?:\.\d+)?-\d+(?:\.\d+)?\)/g, '').replace(/\s+/g, ' ').trim();
}

const reOf = (t: ModTemplate, tail: boolean): RegExp => new RegExp('^' + esc(t.line).split('#').join(NUM) + (tail ? ' (.+)$' : '$'), 'i');
const starts = (tail: string, words: string[]): boolean => words.some((w) => tail.toLowerCase().startsWith(w.toLowerCase() + ' '));
function modOf(t: ModTemplate, m: RegExpExecArray, sign: number): LineMod | undefined {
  if (t.kind === 'later') return undefined;
  const list = (s: string): HitType[] => s.split(',').filter((x) => HIT_TYPES.includes(x as HitType)) as HitType[];
  const types = t.types ? list(t.types) : HIT_TYPES;
  return { id: t.id, kind: t.kind, value: sign * Number(m[1]), ...(t.kind === 'added' ? { max: Number(m[2]) } : {}), types, use: t.use, needs: t.needs, ...(t.kind === 'gain' && t.from ? { from: list(t.from) } : {}) };
}

// One line. weapon: the line sits on a weapon, so a local line (counted by the weapon card) is not about the skill hit here.
export function classifyLine(text: string, table: ModTable, weapon = false): LineResult {
  const line = cleanLine(text);
    const bond = /^Bonded:\s*(.+)$/i.exec(line);
    if (bond) {
      const r = classifyLine(bond[1], table, weapon);
      return { ...r, line, ...(r.status === 'counted' ? { status: 'condition' as const, condition: 'Bonded' } : {}) };
    }
    if ((table.notDamage ?? []).some((w) => line.includes(w))) return { line, status: 'other', why: 'not about damage' };
    if ((table.defence ?? []).some((w) => line.includes(w))) return { line, status: 'other', why: 'belongs to Defence' };
  const neg = /(\d)% (reduced|less) /.exec(line);
  const read = neg ? line.replace(neg[0], `${neg[1]}% ${neg[2] === 'less' ? 'more' : 'increased'} `) : line;
  const sign = neg ? -1 : 1;
  for (const t of table.templates) {
    const m = reOf(t, false).exec(read);
    if (!m) continue;
    if (weapon && t.local) return { line, status: 'other', why: 'counted on the weapon card' };
    if (t.kind === 'later') return { line, status: 'later', why: t.why ?? 'not in the maths yet' };
        return t.cond ? { line, status: 'condition', mod: modOf(t, m, sign), condition: t.cond } : { line, status: 'counted', mod: modOf(t, m, sign) };
  }
  for (const t of table.templates) {
    const m = reOf(t, true).exec(read);
    if (!m) continue;
    const tail = m[m.length - 1];
    const cw = (table.counted ?? []).find((c) => tail.toLowerCase().startsWith(c.words.toLowerCase()));
        if (cw && t.kind !== 'later') {
          const mod = modOf(t, m, sign);
          return { line, status: 'condition', mod: mod && { ...mod, value: mod.value * cw.times }, condition: `${tail} (counts ${cw.times} when ticked)` };
        }
        if (starts(tail, table.scaling)) return { line, status: 'later', why: 'scales with something the import does not keep' };
    if (!starts(tail, table.conditions)) continue;
    if (t.kind === 'later') return { line, status: 'later', why: t.why ?? 'not in the maths yet' };
    return { line, status: 'condition', mod: modOf(t, m, sign), condition: tail };
  }
  if (table.other.some((w) => line.includes(w))) return { line, status: 'other' };
  return table.damageWords.some((w) => line.includes(w)) ? { line, status: 'unknown' } : { line, status: 'other' };
}

// Does a counted mod reach this skill? use: spell or attack only; needs: a skill type the skill must have (Projectile, Area, Melee).
export function modApplies(m: LineMod, skillTypes: string[], kind: SkillKind): boolean {
  return (!m.use || m.use === kind) && (!m.needs || skillTypes.includes(m.needs));
}

// Our own site's copy of the table, fresh each time (no-store), so new wording needs no release. Never throws: no table is null.
export async function loadModTable(fetchFn: (u: string, i?: { cache?: 'no-store' }) => Promise<{ ok: boolean; text: () => Promise<string> }> = (u, i) => fetch(u, i), now: () => number = Date.now): Promise<ModTable | null> {
  try {
    const r = await fetchFn(`${MOD_LINES_FILE}?ts=${now()}`, { cache: 'no-store' });
    return r.ok ? parseModTable(JSON.parse(await r.text())) : null;
  } catch {
    return null;
  }
}
