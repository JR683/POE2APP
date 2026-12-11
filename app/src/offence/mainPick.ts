// MS1: the skill the Offence tab works out (approved mockups MS1-A and MS1-D). The pick is saved in this browser only
// (localStorage key poe2app.mainSkill), the same way the enemy pick is (poe2app.enemy). Nothing here is fetched.
import type { GearItem } from '../gear';
import { weaponSets } from '../vsWeapons';
import type { SkillData } from '../skillDataLib';
import type { GemSet } from './gemLoader';
import { mainSkillUse } from './skillMaths';
import type { Offence, OffenceSkill } from './skills';
import type { WeaponStats } from './weapon';

export const MAIN_KEY = 'poe2app.mainSkill';
// What is saved: the group's name, its gem level and where it comes from (an item, or null for a gem).
export interface MainSave {
  name: string;
  level: number;
  source: string | null;
}
interface KeyStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
function browserStore(): KeyStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
export function loadMainPick(store: KeyStore | null = browserStore()): MainSave | null {
  try {
    const v = JSON.parse(store?.getItem(MAIN_KEY) ?? 'null') as Partial<MainSave> | null;
    if (!v || typeof v.name !== 'string' || !v.name) return null;
    const level = Number(v.level);
    return {
      name: v.name.slice(0, 80),
      level: Number.isFinite(level) ? level : 0,
      source: typeof v.source === 'string' ? v.source.slice(0, 80) : null,
    };
  } catch {
    return null;
  }
}
export function saveMainPick(p: MainSave | null, store: KeyStore | null = browserStore()): void {
  try {
    store?.setItem(MAIN_KEY, JSON.stringify(p));
  } catch {
    // Storage full or blocked: the pick lasts until the page closes.
  }
}
export const saveOf = (g: OffenceSkill): MainSave => ({ name: g.name, level: g.level, source: g.source });

export interface Choice {
  index: number;
  name: string;
  label: string;
}
// Every skill group of the import, in the import's order, Path of Building's main skill marked.
export function choicesOf(o: Offence | undefined): Choice[] {
  const out: Choice[] = [];
  (o?.groups ?? []).forEach((g, index) => {
    if (!g.name) return;
    const tags = [`level ${g.level}`];
    if (index === o!.main - 1) tags.push('main in Path of Building');
    if (!g.enabled) tags.push('switched off');
    out.push({ index, name: g.name, label: `${g.name} (${tags.join(', ')})` });
  });
  return out;
}

export interface Resolved {
  index: number | null; // the picked group, or null for Path of Building's own main skill
  stale: string | null; // the saved skill's name when this import no longer has it
}
// The saved pick against this import: the same name, source and level; else the same name and source at another level.
export function resolvePick(o: Offence | undefined, save: MainSave | null): Resolved {
  if (!o || !save) return { index: null, stale: null };
  const same = (g: OffenceSkill): boolean => {
    return g.name === save.name && (g.source ?? null) === (save.source ?? null);
  };
  const exact = o.groups.findIndex((g) => same(g) && g.level === save.level);
  const at = exact >= 0 ? exact : o.groups.findIndex(same);
  if (at < 0) return { index: null, stale: save.name };
  return { index: at === o.main - 1 ? null : at, stale: null };
}

// The weapon set a group uses: the only set it is switched on in, else the set of Path of Building's main skill.
export function setOf(o: Offence, g: OffenceSkill): 1 | 2 {
  if (g.set1 && !g.set2) return 1;
  if (g.set2 && !g.set1) return 2;
  return o.weaponSet;
}
// The import as the cards read it when a group is picked: main moves to it and the weapon follows its set.
// pobMain keeps Path of Building's own main skill, for the check and for the note on the cards.
export function pickedOffence(o: Offence, index: number | null, gear?: GearItem[]): Offence {
  const g = index === null ? undefined : o.groups[index];
  if (index === null || !g) return o;
  const set = setOf(o, g);
  const next: Offence = { ...o, main: index + 1, pobMain: o.main };
  if (set === o.weaponSet) return next;
  const w = weaponSets(o, gear).find((s) => s.set === set);
  return { ...next, weaponSet: set, weapon: w ? w.main : null, offhand: w ? w.off : null };
}

const KINDS: Record<string, string> = {
  Warcry: 'warcry',
  Herald: 'herald',
  AppliesCurse: 'curse',
  Mark: 'mark',
};
// Why a picked skill has no numbers here, or null when the cards can work it out.
export function notWorked(
  o: Offence | undefined,
  set: GemSet | null | undefined,
  skills: SkillData | null | undefined,
  ws: WeaponStats | null | undefined,
  cls: string | null | undefined,
): string | null {
  const u = mainSkillUse(o, set);
  if (u.status === 'no-gem-data') return 'the gem data is not loaded yet.';
  if (u.status === 'no-skill') return 'the import has no skill name for it.';
  if (u.status === 'not-found')
    return "the game's skill data has no entry for it, so it has no numbers here.";
  const types = u.skill?.types ?? [];
  const kind = types.map((t) => KINDS[t]).find(Boolean);
  if (kind) return `it is a ${kind}: it works through your other skills and has no hit of its own.`;
  if (u.status === 'attack') {
    const e = skills?.skills.find((s) => s.name === u.name);
    if (!e) return "the game's skill data has no weapon numbers for it.";
    if (!cls || !e.weapons.includes(cls)) {
      return `it needs ${e.weapons.join(' or ')}, and the weapon in its set is ${cls ?? 'not in this import'}.`;
    }
    return ws ? null : "the weapon's numbers are not worked out.";
  }
  if (u.status === 'ok' && !u.result?.perHit)
    return 'it has no hit damage of its own (a buff, a block or a movement skill).';
  return null;
}
