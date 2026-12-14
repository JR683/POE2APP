// P09a: the plan for the game's own Build Planner, and the .build file made from it (GGG developer docs, "Build Planner", version 1).
// Pure functions only: the file is made in the browser and downloaded, nothing is fetched or written for the game. A plan holds node ids,
// gem ids, names and notes, never a Path of Building code or link.
import type { Character } from './pobImport';
import type { TreeData } from './treeDataLib';
import type { GearItem } from './gear';
import { SLOT_TAGS, fitBlocks, noteLines, wornLines } from './gearBlocks';
import type { GearBlock } from './gearBlocks';

export const BUILD_AUTHOR = 'POE2APP';
export const NOTE_MAX = 300;
export interface PlanPassive { id: string; node: number; name: string; kind: string; auto: string; note: string }
export interface PlanSupport { id: string; name: string; note?: string }
export interface PlanSkill { id: string; name: string; level: number; supports: PlanSupport[]; note: string }
export interface PlanLeft { name: string; from: string; slot?: string | null; rarity?: string | null; supports?: string[]; base?: string | null } // slot is the Path of Building 2 slot name
export interface PlanWorn { id: string; name: string; base: string; rarity: string; lines: string[] } // GN1: a worn item on a slot that is not a weapon
export interface BuildSlot { inventory_id: string; unique_name?: string; additional_text: string }
export interface Plan {
  schema: 1; name: string; description: string; ascendancy: string; patch: string | null;
  passives: PlanPassive[]; skills: PlanSkill[];
  left: PlanLeft[]; // skills the game gives you (items, default attack): not gems, so not in the file
  missing: number; // allocated nodes that this tree does not know
  gear?: Record<string, string>; // your own notes on inventory slots: GGG inventory id to text
  worn?: PlanWorn[]; // GN1: the worn items at import (missing in plans made before 0.21.33 or from a .build file)
}
export interface PlanResult { plan: Plan | null; problem: string | null; warnings: string[] }

// The note as it goes into the file: no control characters, trimmed, at most NOTE_MAX characters.
export const cleanNote = (s: string): string => s.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, NOTE_MAX);
const join = (a: string, b: string): string => cleanNote([a, b].map((s) => s.trim()).filter(Boolean).join(' '));
const NOT_FILE_KINDS = ['c', 'A']; // class start and ascendancy start are free, not picks

const noPlan = (problem: string): PlanResult => ({ plan: null, problem, warnings: [] });
const baseOf = (source: string): string => (source.startsWith('Item:') ? source.split(':').slice(2).join(':').split(',').slice(1).join(',').trim().slice(0, 60) : '');
const itemOf = (source: string): string => (source.startsWith('Item:') ? source.split(':').slice(2).join(':').split(',')[0].trim() || 'an item' : 'the game');

// BPICONS1b: the allocated nodes a tree does not know, and the words for them: the node ids, both tree versions and what to do.
export function lostNodes(c: Character, tree: TreeData): number[] {
  const known = new Set(tree.nodes.filter((n) => n[8]).map((n) => n[0]));
  return [...new Set(c.tree?.nodes ?? [])].filter((id) => !known.has(id)).sort((a, b) => a - b);
}
export function missingWords(ids: number[], count: number, from: string | null | undefined, now: string | null): string {
  const n = ids.length || count;
  const which = ids.length ? ` (node${n === 1 ? '' : 's'} ${ids.slice(0, 6).join(', ')}${n > 6 ? ', ...' : ''})` : '';
  const pob = from ? `uses tree ${from.split('_').join('.')}` : 'tree version was not kept at import';
  return `${n} allocated passive${n === 1 ? '' : 's'}${which} ${n === 1 ? 'is' : 'are'} not on this tree (patch ${now ?? 'unknown'}) and left out of the file. Your Path of Building 2 build ${pob}. In Path of Building 2, switch the build to the current tree version and save, then import it again on the Character page.`;
}

// TREE10B: a build made for another tree version than the tree data. Most passive ids stay the same between versions, but some are reused for a
// different passive, so a plan can look fine and still be wrong. Major and minor only (PoB writes 0_5, the tree patch is 1.0.0). Empty when it matches or is unknown.
export function treeDrift(from: string | null | undefined, now: string | null): string {
  const pick = (v: string | null | undefined): string | null => { const m = /^(\d+)[._](\d+)/.exec(v ?? ''); return m ? `${m[1]}.${m[2]}` : null; };
  const a = pick(from), b = pick(now);
  if (!a || !b || a === b) return '';
  return `Your Path of Building 2 build uses tree ${a} and the app's tree data is ${b}. Some passives were moved or replaced between the two, so some of the ones listed here may not be the ones you picked. In Path of Building 2, switch the build to the current tree version and save, then import it again on the Character page.`;
}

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
    if (g.source) {
      const base = baseOf(g.source);
      left.push({ name: g.name, from: itemOf(g.source), slot: g.slot ?? null, rarity: g.sourceRarity ?? null, supports: [...g.supports], ...(base ? { base } : {}) });
    }
    else if (g.gemId && !skills.some((s) => s.id === g.gemId)) {
      const ids = g.supportIds ?? [];
      const sup = g.supports.map((name, i) => ({ id: ids[i] ?? '', name })).filter((s) => s.id);
      skills.push({ id: g.gemId, name: g.name, level: g.level, note: '', supports: sup });
      // IMPORTFIX1: the other active gems of the group (a curse in Blasphemy) are skills of their own, with the same supports.
      for (const x of g.extras ?? []) {
        if (x.gemId && !skills.some((s) => s.id === x.gemId)) skills.push({ id: x.gemId, name: x.name, level: x.level, note: '', supports: sup.map((s) => ({ ...s })) });
      }
    }
  }
  const warnings: string[] = [];
  if (missing > 0) warnings.push(missingWords(lostNodes(c, tree), missing, c.treeVersion, tree.patch));
  const drift = treeDrift(c.treeVersion, tree.patch);
  if (drift) warnings.push(drift);
  if (!skills.length && (c.offence?.groups ?? []).some((g) => !g.source)) warnings.push('This character was imported before skill ids were kept, so the file has no skills. Import it again on the Character page.');
  const worn = wornOf(c.gear);
  const asc = c.ascendancy || '';
  return {
    plan: {
      schema: 1, name: `${asc || c.className} build, level ${c.level}`, ascendancy: ct.ascendancy, patch: tree.patch === 'unknown' ? null : tree.patch,
      description: `${asc ? `${asc} (${c.className})` : c.className}, level ${c.level}. Planned in ${BUILD_AUTHOR} from a Path of Building 2 import.`,
      passives, skills, left, missing, ...(worn.length ? { worn } : {}),
    },
    problem: null, warnings,
  };
}

export interface BuildFile {
  name: string; author: string; description: string; ascendancy?: string;
  passives?: (string | { id: string; additional_text: string })[];
  skills?: { id: string; additional_text?: string; support_skills?: (string | { id: string; additional_text: string })[] }[];
  inventory_slots?: BuildSlot[];
}

// The file in GGG's shape. Plain ids unless there is a note; empty lists and empty notes are left out.
export function makeBuildFile(plan: Plan, author: string = BUILD_AUTHOR): BuildFile {
  const out: BuildFile = { name: plan.name.trim() || 'Untitled Build', author, description: withAlsoUses(plan) };
  if (plan.ascendancy) out.ascendancy = plan.ascendancy;
  if (plan.passives.length) out.passives = plan.passives.map((p) => { const t = join(p.auto, p.note); return t ? { id: p.id, additional_text: t } : p.id; });
  if (plan.skills.length) {
    out.skills = plan.skills.map((s) => ({
      id: s.id, ...(cleanNote(s.note) ? { additional_text: cleanNote(s.note) } : {}),
      ...(s.supports.length ? { support_skills: s.supports.map((x) => (cleanNote(x.note ?? '') ? { id: x.id, additional_text: cleanNote(x.note ?? '') } : x.id)) } : {}),
    }));
  }
  const slots = slotNotes(plan);
  if (slots.length) out.inventory_slots = slots;
  return out;
}
export const buildFileText = (plan: Plan): string => JSON.stringify(makeBuildFile(plan), null, 2) + '\n';
export const buildFileName = (name: string): string => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'build'}.build`;

// P10a: an "Also uses:" line in the description and notes on the inventory slots that grant skills. GGG's docs list Weapon1, BodyArmour1, Helm1, Ring2 and the like;
// Weapon2 (the swap weapon set), Flask1 and Charm1 are not in GGG's docs yet (community-tested), so every id lives in this one table.
export const SLOT_IDS: Record<string, string> = {
  'Weapon 1': 'Weapon1', 'Weapon 2': 'Weapon1', 'Weapon 1 Swap': 'Weapon2', 'Weapon 2 Swap': 'Weapon2', Helmet: 'Helm1', 'Body Armour': 'BodyArmour1', Gloves: 'Gloves1',
  Boots: 'Boots1', Amulet: 'Amulet1', Belt: 'Belt1', 'Ring 1': 'Ring1', 'Ring 2': 'Ring2',
};
export function slotIdOf(slot: string | null | undefined): string | null {
  const s = (slot ?? '').trim();
  if (Object.prototype.hasOwnProperty.call(SLOT_IDS, s)) return SLOT_IDS[s];
  return /^Flask \d+$/.test(s) ? 'Flask1' : /^Charm \d+$/.test(s) ? 'Charm1' : null;
}
export const DESCRIPTION_MAX = 400;
const SLOT_NOTE_MAX = 1000;
const fromGame = (l: PlanLeft): boolean => l.from === 'the game';

// The description plus one plain line such as "Also uses: Harbinger of Madness (Sadist's Mercy), Mace Strike (weapon)." Too long a list ends with "and N more".
export function withAlsoUses(plan: Plan): string {
  const base = plan.description.trimEnd();
  if (!plan.left.length || /Also uses:/.test(base)) return base;
  const parts = [...new Set(plan.left.map((l) => `${l.name} (${fromGame(l) ? 'weapon' : l.from})`))];
  const head = base ? `${base} Also uses: ` : 'Also uses: ';
  const text = (n: number) => `${head}${parts.slice(0, n).join(', ')}${n < parts.length ? `, and ${parts.length - n} more` : ''}.`;
  let shown = parts.length;
  while (shown > 1 && text(shown).length > DESCRIPTION_MAX) shown--;
  return text(shown).slice(0, DESCRIPTION_MAX);
}

// GN1: the item blocks of each inventory id. An item that grants skills (never the default attack) with each skill and its supports;
// then, on a slot no such item uses, the worn item from the import with its name, base and two short lines.
export function slotBlocks(plan: Plan): [string, GearBlock[]][] {
  const by = new Map<string, GearBlock[]>();
  for (const x of plan.left) {
    const id = fromGame(x) ? null : slotIdOf(x.slot);
    if (!id) continue;
    const list = by.get(id) ?? [];
    let b = list.find((y) => y.name === x.from);
    if (!b) {
      b = { name: x.from, base: x.base ?? '', unique: /^unique$/i.test(x.rarity ?? ''), skills: [], lines: [] };
      list.push(b);
    }
    b.skills.push({ name: x.name, supports: (x.supports ?? []).filter(Boolean) });
    by.set(id, list);
  }
  // H9: a weapon set holds two items; one that grants a skill already has its block above, the other is added here as a worn item.
  for (const w of plan.worn ?? []) {
    const block: GearBlock = { name: w.name, base: w.base, unique: /^unique$/i.test(w.rarity), skills: [], lines: w.lines };
    const list = by.get(w.id);
    if (!list) by.set(w.id, [block]);
    else if (WEAPON_IDS.includes(w.id) && !list.some((b) => b.name === w.name)) list.push(block);
  }
  return [...by];
}
// H9: a weapon set holds two items (main hand and off hand), so the two weapon ids take two worn items each; every other slot takes one.
export const WEAPON_IDS = ['Weapon1', 'Weapon2'];
export const WORN_IDS = ['Helm1', 'BodyArmour1', 'Gloves1', 'Boots1', 'Amulet1', 'Belt1', 'Ring1', 'Ring2', ...WEAPON_IDS];
// GN1: the worn items of the ten slots (H9: weapons too), a snapshot of the import, not advice.
export function wornOf(gear: GearItem[] | undefined): PlanWorn[] {
  const out: PlanWorn[] = [];
  for (const g of gear ?? []) {
    const id = slotIdOf(g.slot);
    if (!id || !WORN_IDS.includes(id) || !g.name || out.filter((w) => w.id === id).length >= (WEAPON_IDS.includes(id) ? 2 : 1)) continue;
    out.push({ id, name: g.name, base: g.base, rarity: g.rarity, lines: wornLines(g) });
  }
  return out;
}
// H9: a plan made before weapons were kept has none of the import's weapons; withWorn reads the worn items again and changes nothing else.
export function weaponsMissing(plan: Plan, gear: GearItem[] | undefined): boolean {
  return wornOf(gear).some((w) => WEAPON_IDS.includes(w.id) && !(plan.worn ?? []).some((x) => x.id === w.id && x.name === w.name));
}
export const withWorn = (plan: Plan, gear: GearItem[] | undefined): Plan => ({ ...plan, worn: wornOf(gear) });
// GN1: one note per inventory id, in the block layout (gearBlocks.ts). unique_name only when exactly one unique item feeds the entry.
export function itemSlotNotes(p: Plan): BuildSlot[] {
  return slotBlocks(p).map(([id, all]) => {
    const lines = noteLines(fitBlocks(all, SLOT_NOTE_MAX)).map((l) => (SLOT_TAGS ? l : plainNote(l)));
    const unique = all.length === 1 && all[0].unique;
    return { inventory_id: id, ...(unique ? { unique_name: all[0].name } : {}), additional_text: lines.join('\n') };
  });
}
// Before GN1 (0.21.32 and older): one line per granted skill. Not written to the file any more; the tests compare lengths with it.
export function legacySlotNotes(plan: Plan): BuildSlot[] {
  const by = new Map<string, PlanLeft[]>();
  for (const l of plan.left) {
    const id = fromGame(l) ? null : slotIdOf(l.slot);
    if (id) by.set(id, [...(by.get(id) ?? []), l]);
  }
  return [...by].map(([id, ls]) => {
    const lines = ls.map((l) => {
      const sup = (l.supports ?? []).filter(Boolean);
      return `<silver>{${l.from}} grants ${l.name}${sup.length ? `, supported by ${sup.join(', ')}` : ''}.`;
    });
    while (lines.length > 1 && lines.join('\n').length > SLOT_NOTE_MAX) lines.pop();
    const items = [...new Set(ls.map((l) => l.from))];
    const unique = items.length === 1 && /^unique$/i.test(ls[0].rarity ?? '');
    return { inventory_id: id, ...(unique ? { unique_name: items[0] } : {}), additional_text: lines.join('\n') };
  });
}

// P10b: the slots the planner can put a note on. Flask1 and Charm1 only show as rows when an item grants a skill there.
export const SLOT_LABELS: Record<string, string> = {
  Weapon1: 'Weapon set 1', Weapon2: 'Weapon set 2', Helm1: 'Helmet', BodyArmour1: 'Body armour', Gloves1: 'Gloves', Boots1: 'Boots', Amulet1: 'Amulet', Belt1: 'Belt',
  Ring1: 'Ring 1', Ring2: 'Ring 2', Flask1: 'Flask', Charm1: 'Charm',
};
export const GEAR_ORDER = ['Weapon1', 'Weapon2', 'Helm1', 'BodyArmour1', 'Gloves1', 'Boots1', 'Amulet1', 'Belt1', 'Ring1', 'Ring2'];

// The notes as they go into the file: what the items grant, then your own note for that slot on a last line of its own. A slot with only your note gets an entry without a unique name.
export function slotNotes(plan: Plan): BuildSlot[] {
  const own = (id: string): string => cleanNote(plan.gear?.[id] ?? '');
  const items = itemSlotNotes(plan);
  const out = items.map((s) => (own(s.inventory_id) ? { ...s, additional_text: `${s.additional_text}\n${own(s.inventory_id)}` } : s));
  for (const id of Object.keys(SLOT_LABELS)) if (own(id) && !items.some((s) => s.inventory_id === id)) out.push({ inventory_id: id, additional_text: own(id) });
  return out;
}
// A note as plain text for the app: GGG's tags such as <silver>{...} removed, the words inside kept.
export function plainNote(s: string): string {
  let out = '';
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const m = /^<[^<>{}]*>\{/.exec(s.slice(i));
    if (m) { depth++; i += m[0].length - 1; } else if (s[i] === '}' && depth > 0) depth--; else out += s[i];
  }
  return out;
}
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
