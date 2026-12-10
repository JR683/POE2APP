// P09a: the plan for the game's own Build Planner, and the .build file made from it (GGG developer docs, "Build Planner", version 1).
// Pure functions only: the file is made in the browser and downloaded, nothing is fetched or written for the game. A plan holds node ids,
// gem ids, names and notes, never a Path of Building code or link.
import type { Character } from './pobImport';
import type { TreeData } from './treeDataLib';

export const BUILD_AUTHOR = 'POE2APP';
export const NOTE_MAX = 300;
export interface PlanPassive { id: string; node: number; name: string; kind: string; auto: string; note: string }
export interface PlanSupport { id: string; name: string; note?: string }
export interface PlanSkill { id: string; name: string; level: number; supports: PlanSupport[]; note: string }
export interface Plan {
  schema: 1; name: string; description: string; ascendancy: string; patch: string | null;
  passives: PlanPassive[]; skills: PlanSkill[];
  left: { name: string; from: string }[]; // skills the game gives you (items, default attack): not gems, so not in the file
  missing: number; // allocated nodes that this tree does not know
}
export interface PlanResult { plan: Plan | null; problem: string | null; warnings: string[] }

// The note as it goes into the file: no control characters, trimmed, at most NOTE_MAX characters.
export const cleanNote = (s: string): string => s.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, NOTE_MAX);
const join = (a: string, b: string): string => cleanNote([a, b].map((s) => s.trim()).filter(Boolean).join(' '));
const NOT_FILE_KINDS = ['c', 'A']; // class start and ascendancy start are free, not picks

const noPlan = (problem: string): PlanResult => ({ plan: null, problem, warnings: [] });
const itemOf = (source: string): string => (source.startsWith('Item:') ? source.split(':').slice(2).join(':').split(',')[0].trim() || 'an item' : 'the game');

// The plan for a character: every allocated passive (with the attribute choice as a note) and every gem skill with its supports.
export function planFromCharacter(c: Character | null, tree: TreeData | null): PlanResult {
  if (!c) return noPlan('Import your character first (Character page).');
  const ct = c.tree;
  if (!ct) return noPlan('This character was imported before passives were kept. Import it again on the Character page.');
  if (!tree) return noPlan('The passive tree data is not loaded yet.');
  if (!tree.nodes.some((n) => typeof n[8] === 'string' && n[8])) return noPlan('The saved game data has no passive ids yet. It refreshes by itself every hour; to refresh it now run node scripts\\fetch-game-data.mjs in the app folder.');
  const byId = new Map(tree.nodes.map((n) => [n[0], n] as const));
  const attr = new Map<number, string>();
  for (const [name, list] of [['Strength', ct.str], ['Dexterity', ct.dex], ['Intelligence', ct.int]] as const) for (const id of list) attr.set(id, name);
  const passives: PlanPassive[] = [];
  let missing = 0;
  for (const id of [...new Set(ct.nodes)].sort((a, b) => a - b)) {
    const n = byId.get(id);
    if (!n || !n[8]) { missing++; continue; }
    if (NOT_FILE_KINDS.includes(n[3])) continue;
    const pick = n[3] === 'a' ? attr.get(id) : undefined;
    passives.push({ id: n[8], node: id, name: pick ?? (n[4] || n[8]), kind: n[3], auto: pick ? `Take ${pick} here.` : '', note: '' });
  }
  const skills: PlanSkill[] = [];
  const left: Plan['left'] = [];
  for (const g of c.offence?.groups ?? []) {
    if (!g.name || !g.enabled) continue;
    if (g.source) left.push({ name: g.name, from: itemOf(g.source) });
    else if (g.gemId && !skills.some((s) => s.id === g.gemId)) {
      const ids = g.supportIds ?? [];
      skills.push({ id: g.gemId, name: g.name, level: g.level, note: '', supports: g.supports.map((name, i) => ({ id: ids[i] ?? '', name })).filter((s) => s.id) });
    }
  }
  const warnings: string[] = [];
  if (missing > 0) warnings.push(`${missing} allocated passives are not on this tree and are left out of the file.`);
  if (!skills.length && (c.offence?.groups ?? []).some((g) => !g.source)) warnings.push('This character was imported before skill ids were kept, so the file has no skills. Import it again on the Character page.');
  const asc = c.ascendancy || '';
  return {
    plan: {
      schema: 1, name: `${asc || c.className} build, level ${c.level}`, ascendancy: ct.ascendancy, patch: tree.patch === 'unknown' ? null : tree.patch,
      description: `${asc ? `${asc} (${c.className})` : c.className}, level ${c.level}. Planned in ${BUILD_AUTHOR} from a Path of Building 2 import.`,
      passives, skills, left, missing,
    },
    problem: null, warnings,
  };
}

export interface BuildFile {
  name: string; author: string; description: string; ascendancy?: string;
  passives?: (string | { id: string; additional_text: string })[];
  skills?: { id: string; additional_text?: string; support_skills?: (string | { id: string; additional_text: string })[] }[];
}

// The file in GGG's shape. Plain ids unless there is a note; empty lists and empty notes are left out.
export function makeBuildFile(plan: Plan, author: string = BUILD_AUTHOR): BuildFile {
  const out: BuildFile = { name: plan.name.trim() || 'Untitled Build', author, description: plan.description };
  if (plan.ascendancy) out.ascendancy = plan.ascendancy;
  if (plan.passives.length) out.passives = plan.passives.map((p) => { const t = join(p.auto, p.note); return t ? { id: p.id, additional_text: t } : p.id; });
  if (plan.skills.length) {
    out.skills = plan.skills.map((s) => ({
      id: s.id, ...(cleanNote(s.note) ? { additional_text: cleanNote(s.note) } : {}),
      ...(s.supports.length ? { support_skills: s.supports.map((x) => (cleanNote(x.note ?? '') ? { id: x.id, additional_text: cleanNote(x.note ?? '') } : x.id)) } : {}),
    }));
  }
  return out;
}
export const buildFileText = (plan: Plan): string => JSON.stringify(makeBuildFile(plan), null, 2) + '\n';
export const buildFileName = (name: string): string => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'build'}.build`;

// A gem name from its item id when the file is all we have: ".../SkillGemInfernalCry" becomes "Infernal Cry".
export const gemNameOf = (id: string): string => (id.split('/').pop() ?? id).replace(/^(SkillGem|SupportGem)/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim() || id;

export interface ImportResult { plan: Plan | null; problem: string | null; unknownPassives: string[]; ignored: string[] }
const obj = (x: unknown): Record<string, unknown> => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const str = (x: unknown): string => (typeof x === 'string' ? x : '');

// Reads a .build file the user picked. Passive ids the tree does not know are kept and listed; level stages, weapon sets and gear hints are not kept and are named.
export function parseBuildFile(text: string, tree: TreeData | null): ImportResult {
  const bad = (problem: string): ImportResult => ({ plan: null, problem, unknownPassives: [], ignored: [] });
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return bad('That file is not valid JSON, so it is not a .build file.');
  }
  const f = obj(raw);
  if (!str(f.name).trim()) return bad('A .build file needs a name, and this one has none.');
  const byKey = new Map((tree?.nodes ?? []).filter((n) => n[8]).map((n) => [n[8] as string, n] as const));
  const ignored = new Set<string>();
  const seen = (o: Record<string, unknown>) => {
    if (o.level_interval !== undefined) ignored.add('level stages');
    if (o.weapon_set !== undefined) ignored.add('weapon sets');
  };
  const unknown: string[] = [];
  const passives: PlanPassive[] = [];
  for (const e of Array.isArray(f.passives) ? f.passives : []) {
    const o = typeof e === 'string' ? { id: e } : obj(e);
    const id = str(o.id);
    if (!id) continue;
    seen(o);
    const n = byKey.get(id);
    if (!n && tree) unknown.push(id);
    passives.push({ id, node: n ? n[0] : 0, name: n ? n[4] || id : id, kind: n ? n[3] : 's', auto: '', note: cleanNote(str(o.additional_text)) });
  }
  const skills: PlanSkill[] = [];
  for (const e of Array.isArray(f.skills) ? f.skills : []) {
    const o = typeof e === 'string' ? { id: e } : obj(e);
    const id = str(o.id);
    if (!id) continue;
    seen(o);
    const supports: PlanSupport[] = [];
    for (const s of Array.isArray(o.support_skills) ? o.support_skills : []) {
      const so = typeof s === 'string' ? { id: s } : obj(s);
      if (!str(so.id)) continue;
      seen(so);
      supports.push({ id: str(so.id), name: gemNameOf(str(so.id)), note: cleanNote(str(so.additional_text)) });
    }
    skills.push({ id, name: gemNameOf(id), level: 0, supports, note: cleanNote(str(o.additional_text)) });
  }
  if (Array.isArray(f.inventory_slots) && f.inventory_slots.length) ignored.add('gear hints');
  return {
    plan: { schema: 1, name: str(f.name).trim().slice(0, 80), description: str(f.description).slice(0, 400), ascendancy: str(f.ascendancy), patch: tree && tree.patch !== 'unknown' ? tree.patch : null, passives, skills, left: [], missing: 0 },
    problem: null, unknownPassives: unknown, ignored: [...ignored],
  };
}
