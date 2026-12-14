// P09b: keeping the plan in this browser and the small pure pieces behind the Build Planner page. One saved plan (v1). No codes, no links.
import type { Store } from './pobImport';
import { NOTE_MAX, SLOT_LABELS, WEAPON_IDS, WORN_IDS, buildFileName, buildFileText, cleanNote } from './buildFileLib';
import { WORN_LINE_MAX } from './gearBlocks';
import type { ImportResult, Plan, PlanPassive } from './buildFileLib';

export const PLAN_KEY = 'poe2app.plan';
const MAX_PASSIVES = 400;
const MAX_SKILLS = 40;
const MAX_SUPPORTS = 12;
const str = (x: unknown, n: number): string => (typeof x === 'string' ? x.slice(0, n) : '');
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const rec = (x: unknown): Record<string, unknown> => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

// A saved plan checked field by field; anything that is not a plan gives null.
export function cleanPlan(raw: unknown): Plan | null {
  const o = rec(raw);
  if (o.schema !== 1 || !str(o.name, 80).trim()) return null;
  const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0);
  const note = (x: unknown): string => cleanNote(str(x, NOTE_MAX));
  const list = (x: unknown, max: number): Record<string, unknown>[] => arr(x).slice(0, max).map(rec);
  const gear: Record<string, string> = {};
  for (const id of Object.keys(SLOT_LABELS)) if (note(rec(o.gear)[id])) gear[id] = note(rec(o.gear)[id]);
  const worn = list(o.worn, 16).filter((w) => WORN_IDS.includes(str(w.id, 12)) && str(w.name, 60)).map((w) => ({
    id: str(w.id, 12), name: str(w.name, 60), base: str(w.base, 60), rarity: str(w.rarity, 12),
    lines: arr(w.lines).filter((l): l is string => typeof l === 'string').slice(0, 2).map((l) => cleanNote(l).slice(0, WORN_LINE_MAX)),
  })).filter((w, i, a) => a.filter((x, j) => x.id === w.id && j <= i).length <= (WEAPON_IDS.includes(w.id) ? 2 : 1));
  return {
    schema: 1, ...(Object.keys(gear).length ? { gear } : {}), ...(worn.length ? { worn } : {}), name: str(o.name, 80), description: str(o.description, 400), ascendancy: str(o.ascendancy, 40), patch: str(o.patch, 20) || null, missing: Math.floor(n(o.missing)),
    passives: list(o.passives, MAX_PASSIVES).filter((p) => str(p.id, 80)).map((p) => ({ id: str(p.id, 80), node: n(p.node), name: str(p.name, 80), kind: str(p.kind, 2), auto: note(p.auto), note: note(p.note) })),
    skills: list(o.skills, MAX_SKILLS).filter((s) => str(s.id, 120)).map((s) => ({
      id: str(s.id, 120), name: str(s.name, 60), level: n(s.level), note: note(s.note),
      supports: list(s.supports, MAX_SUPPORTS).filter((x) => str(x.id, 120)).map((x) => ({ id: str(x.id, 120), name: str(x.name, 60), note: note(x.note) })),
    })),
    left: list(o.left, MAX_SKILLS).filter((x) => str(x.name, 60)).map((x) => ({ name: str(x.name, 60), from: str(x.from, 60), slot: str(x.slot, 40) || null, rarity: str(x.rarity, 12) || null, ...(str(x.base, 60) ? { base: str(x.base, 60) } : {}), supports: arr(x.supports).filter((s): s is string => typeof s === 'string').slice(0, MAX_SUPPORTS).map((s) => s.slice(0, 60)) })),
  };
}

export function savePlan(plan: Plan, store: Store | null = browserStore()): boolean {
  if (!store) return false;
  try {
    store.setItem(PLAN_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}
export function loadPlan(store: Store | null = browserStore()): Plan | null {
  try {
    return cleanPlan(JSON.parse(store?.getItem(PLAN_KEY) ?? 'null'));
  } catch {
    return null;
  }
}
// Changing a plan always returns a new one. An empty note removes the note.
export const withName = (plan: Plan, name: string): Plan => ({ ...plan, name: name.slice(0, 80) });
export const withPassiveNote = (plan: Plan, id: string, note: string): Plan => ({ ...plan, passives: plan.passives.map((p) => (p.id === id ? { ...p, note: note.slice(0, NOTE_MAX) } : p)) });
export const withSkillNote = (plan: Plan, id: string, note: string): Plan => ({ ...plan, skills: plan.skills.map((s) => (s.id === id ? { ...s, note: note.slice(0, NOTE_MAX) } : s)) });

export interface PassiveGroup { key: 'asc' | 'keystones' | 'notables' | 'sockets'; title: string; items: PlanPassive[] }
// Named picks by kind, each group sorted by name. Small passives and attribute picks are only counted.
export function passiveGroups(plan: Plan): PassiveGroup[] {
  const asc = (p: PlanPassive) => p.id.startsWith('Ascendancy');
  const pick = (test: (p: PlanPassive) => boolean): PlanPassive[] => plan.passives.filter(test).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return [
    { key: 'asc', title: 'Ascendancy', items: pick((p) => asc(p) && p.kind !== 's' && p.kind !== 'a') },
    { key: 'keystones', title: 'Keystones', items: pick((p) => !asc(p) && p.kind === 'k') },
    { key: 'notables', title: 'Notables', items: pick((p) => !asc(p) && p.kind === 'n') },
    { key: 'sockets', title: 'Jewel sockets', items: pick((p) => p.kind === 'j') },
  ];
}

export interface PlanCounts { points: number; ascendancy: number; notables: number; small: number; attributes: number; skills: number; supports: number; notes: number }
export function planCounts(plan: Plan): PlanCounts {
  const asc = plan.passives.filter((p) => p.id.startsWith('Ascendancy'));
  const main = plan.passives.filter((p) => !p.id.startsWith('Ascendancy'));
  const notes = plan.passives.filter((p) => cleanNote(p.note)).length + plan.skills.filter((s) => cleanNote(s.note)).length + plan.skills.reduce((n, s) => n + s.supports.filter((x) => cleanNote(x.note ?? '')).length, 0) + Object.values(plan.gear ?? {}).filter((t) => cleanNote(t)).length;
  return {
    points: main.length, ascendancy: asc.length, notables: main.filter((p) => p.kind === 'n').length, small: main.filter((p) => p.kind === 's').length, attributes: main.filter((p) => p.kind === 'a').length,
    skills: plan.skills.length, supports: plan.skills.reduce((n, s) => n + s.supports.length, 0), notes,
  };
}

export const planFileName = (plan: Plan): string => buildFileName(plan.name);

// The first lines of the real file, for "Show the file" (Export writes the whole file).
export function filePreview(plan: Plan, lines = 36): string {
  const all = buildFileText(plan).trimEnd().split('\n');
  return all.length <= lines ? all.join('\n') : `${all.slice(0, lines).join('\n')}\n  ... ${all.length - lines} more lines`;
}

// One plain sentence about what an import read, kept as it was, and left out.
export function importMessage(r: ImportResult): string {
  const p = r.plan;
  if (!p) return r.problem ?? 'That file could not be read.';
  const u = r.unknownPassives;
  return [`Read ${p.name}: ${p.passives.length} passives and ${p.skills.length} skills.`,
    u.length ? `${u.length} passive ids are not on this tree and are kept as they are (${u.slice(0, 3).join(', ')}${u.length > 3 ? ', ...' : ''}).` : '',
    r.ignored.length ? `Not kept: ${r.ignored.join(', ')}.` : ''].filter(Boolean).join(' ');
}
