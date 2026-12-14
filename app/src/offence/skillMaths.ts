// O5b: a weapon attack skill on the equipped weapon, from the skill data (O5a) and the weapon's own numbers (O1b): the skill's damage
// multiplier at its gem level times the weapon's hit, attacks a second changed by the skill, and the cooldown limit. Nothing else is counted.
import { levelValue, parseSkills } from '../skillDataLib';
import type { SkillData, SkillEntry } from '../skillDataLib';
import type { Offence } from './skills';
import { WEAPON_DMG, weaponStats } from './weapon';
import { weaponBaseOf } from './bases';
import { speedOf } from './dualWield';
import type { GameIndex, ItemBase } from '../gameDataLib';
import type { MechanicsPack } from '../defence/types';
import type { WeaponDmg, WeaponStats } from './weapon';
import type { ActiveEntry } from '../gemDataLib';
import timeRaw from '../../../data/patch/added-attack-time.json?raw';
import type { GemSet } from './gemLoader';
import type { SupportUse } from './supportMaths';
import { DEFAULT_PACK, evaluate } from './useModel';
import type { Assumptions, UseResult } from './useModel';

export interface SkillHit {
  name: string; part: string; level: number; mult: number; speedMult: number; cooldown: number;
  ranges: Partial<Record<WeaponDmg, { min: number; max: number }>>; avgHit: number;
  freeRate: number; // uses a second with no cooldown
  addedMs: number; // HIT1: attack time the skill adds to the weapon's own, in ms (0 for most skills)
  scales?: boolean; // ATK10: the added time is part of the base time, so attack speed shortens it too (1.0 Added Attack Time)
  minMs?: number; // ATK10: the skill's minimum use time in ms (0 when none)
  rate: number; // uses a second, held back by the cooldown when there is one
  dps: number;
}

// added: flat damage added to the attack (from tree and gear), taken with the weapon hit before the skill multiplier.
export function skillHit(s: SkillEntry, level: number, w: WeaponStats, added: Partial<Record<WeaponDmg, { min: number; max: number }>> = {}, addedMs: number | AttackTime = 0, mod = 1): SkillHit {
  const mult = levelValue(s.mult, level);
  const speedMult = levelValue(s.speed, level);
  const cooldown = levelValue(s.cooldown, level);
  const ranges: SkillHit['ranges'] = {};
  let avgHit = 0;
  for (const t of WEAPON_DMG) {
    const own = w.damage[t];
        const add = added[t];
        const d = own || add ? { min: (own?.min ?? 0) + (add?.min ?? 0), max: (own?.max ?? 0) + (add?.max ?? 0) } : undefined;
    if (!d) continue;
    ranges[t] = { min: d.min * mult, max: d.max * mult };
    avgHit += ((d.min + d.max) / 2) * mult;
  }
  // HIT1: a skill that adds attack time of its own (Leap Slam adds 650 ms) works on 1 / (the weapon's time + that), as Path of Building does.
  // HIT2: Path of Building: Speed = 1 / (base time / round((1 + increased) x more, 2) + added time); the skill's own attack speed changes the weapon rate first.
  // ATK10: 1.0 Added Attack Time is added to the weapon's time before attack speed: speed / (1 / (weapon rate x skill speed) + added). A minimum use time caps the rate.
  const t: AttackTime = typeof addedMs === 'number' ? { ...NO_TIME, ms: addedMs } : addedMs;
  const base = w.attackRate * (1 + speedMult / 100);
  const r0 = base * mod;
  const plus = t.ms / 1000;
  const swing0 = t.ms > 0 && r0 > 0 ? (t.scales ? mod / (1 / base + plus) : 1 / (1 / r0 + plus)) : r0;
  const swing = t.minMs > 0 ? Math.min(swing0, 1000 / t.minMs) : swing0;
  const freeRate = Math.max(0, swing);
  const rate = cooldown > 0 ? Math.min(freeRate, 1 / cooldown) : freeRate;
  return { name: s.name, part: s.part, level, mult, speedMult, cooldown, ranges, avgHit, freeRate, addedMs: t.ms, scales: t.scales, minMs: t.minMs, rate, dps: avgHit * rate };
}

// HIT1: the attack time a skill adds, in ms, from its stat set in the gem data (total_attack_time_+_ms). 0 when it has none.
export function addedAttackMs(skill: ActiveEntry | null | undefined, part: string, level: number): number {
  const s = skill?.sets.find((x) => x.label === part) ?? skill?.sets[0];
  const v = s?.stats.find((x) => x.stat === 'total_attack_time_+_ms')?.values;
  return v === undefined ? 0 : Math.max(0, levelValue(v, level));
}
// ATK10: a skill's own attack time: the gem data first (additional_weapon_base_attack_time_ms, Path of Building's Added Attack Time stat; then
// 0.5 total_attack_time_+_ms, added after attack speed). AT1: then additionalAttackTime in the gem skill data, in seconds (Path of Building 0.26.0,
// 33 skills), divided by the skill's own attack speed as Path of Building does. Else data/patch/added-attack-time.json for gem data with the attack speed it names.
export interface AttackTime { ms: number; scales: boolean; minMs: number; from: string; note: string }
export const NO_TIME: AttackTime = { ms: 0, scales: false, minMs: 0, from: '', note: '' };
export interface TimeEntry { skill: string; addedMs: number | null; speed: number; note?: string; claim: string }
export interface TimeFile { schema: 1; id: string; patchFrom: string; source: { title: string; url: string }; skills: TimeEntry[] }
export function parseTimeFile(text: string): TimeFile | null {
  try {
    const j = JSON.parse(text) as Partial<TimeFile> | null;
    return j && j.schema === 1 && typeof j.patchFrom === 'string' && Array.isArray(j.skills) ? (j as TimeFile) : null;
  } catch {
    return null;
  }
}
export const TIME_FILE = parseTimeFile(timeRaw);
export function attackTimeOf(skill: ActiveEntry | null | undefined, e: SkillEntry, level: number, file: TimeFile | null = TIME_FILE): AttackTime {
  if (!skill) return NO_TIME;
  const s = skill.sets.find((x) => x.label === e.part) ?? skill.sets[0];
  const stat = (id: string): number | null => {
    const v = s?.stats.find((x) => x.stat === id)?.values;
    return v === undefined ? null : Math.max(0, levelValue(v, level));
  };
  const minMs = stat('skill_minimum_use_time_ms') ?? 0;
  const own = stat('additional_weapon_base_attack_time_ms');
  if (own !== null) return { ...NO_TIME, ms: own, scales: true, minMs, from: 'the gem data' };
  const total = stat('total_attack_time_+_ms');
  if (total !== null) return { ...NO_TIME, ms: total, minMs, from: 'the gem data' };
  const aat = skill.levels?.additionalAttackTime; // AT1
  const add = aat === undefined ? 0 : levelValue(aat, level);
  if (add > 0) {
    const by = stat('skill_added_attack_time_by_distance_ms');
    const div = Math.max(0.01, 1 + speedOf(skill, e, level) / 100);
    return { ms: Math.round((add * 1e6) / div) / 1000, scales: true, minMs, from: 'the gem data', note: by ? `a long leap adds up to ${by / 1000} s more (not counted)` : '' };
  }
  const f = file?.skills.find((x) => x.skill === e.name && x.speed === levelValue(e.speed, level));
  if (!f || !file) return { ...NO_TIME, minMs };
  if (f.addedMs === null) return { ...NO_TIME, minMs, note: `${e.name}'s added attack time (not worked out yet)` };
  const note = f.note ? `${f.note} (not counted)` : '';
  return { ms: f.addedMs, scales: true, minMs, from: `${file.source.title}, from patch ${file.patchFrom}`, note };
}
export interface AltSkill { index: number; supports: string[]; hit: SkillHit }
// The other skills of the build that the app can work out: switched on in the weapon set of the main skill, needing a weapon type the
// equipped weapon is, with skill data and a gem level. Best DPS first. Never the main skill itself.
export function altSkills(o: Offence, data: SkillData | null, weaponClass: string | null, w: WeaponStats | null): AltSkill[] {
  if (!data || !weaponClass || !w) return [];
  const out: AltSkill[] = [];
  o.groups.forEach((g, index) => {
    const entry = data.skills.find((s) => s.name === g.name);
    if (index === o.main - 1 || !entry || !g.enabled || !(o.weaponSet === 1 ? g.set1 : g.set2) || g.level < 1 || !entry.weapons.includes(weaponClass)) return;
    if (out.some((a) => a.hit.name === g.name)) return;
    out.push({ index, supports: g.supports, hit: skillHit(entry, g.level, w) });
  });
  return out.sort((a, b) => b.hit.dps - a.hit.dps);
}

// O6d: the main skill through the use model (useModel.ts), the first caller of the new engine: the Offence tab's supports card.
// Spells only; a weapon attack keeps the O5b numbers above until supports on attacks arrive. Gems are found by gem id, then by name.
export type MainUseStatus = 'ok' | 'no-gem-data' | 'no-skill' | 'not-found' | 'attack';
export interface MainUse { status: MainUseStatus; name: string; level: number; skill: ActiveEntry | null; supports: SupportUse[]; missing: string[]; result: UseResult | null; steps: number[] }
export function mainSkillUse(o: Offence | undefined, set: GemSet | null | undefined, a: Assumptions = { pack: DEFAULT_PACK, allProjectilesHit: false }): MainUse {
  const g = o?.groups[o.main - 1];
  const base: MainUse = { status: 'no-skill', name: g?.name ?? '', level: g?.level ?? 0, skill: null, supports: [], missing: [], result: null, steps: [] };
  if (!g || !g.name) return base;
  if (!set?.gems || !set.skills) return { ...base, status: 'no-gem-data' };
  const { gems, skills } = set;
  const gemOf = (id: string | null | undefined, name: string, support: boolean) => gems.gems.find((x) => !!id && x.id === id) ?? gems.gems.find((x) => x.name === name && x.support === support);
  const gem = gemOf(g.gemId, g.name, false);
  const skill = (gem && skills.skills.find((s) => s.effect === gem.effect)) || skills.skills.find((s) => s.name === g.name) || null;
  if (!skill) return { ...base, status: 'not-found' };
  // HIT1: a weapon attack gets its supports too, below.
  const supports: SupportUse[] = [];
  const missing: string[] = [];
  g.supports.forEach((name, i) => {
    const sg = gemOf(g.supportIds?.[i], name, true);
    const support = sg ? gems.supports.find((s) => s.effect === sg.effect) : undefined;
    if (support) supports.push({ support, level: g.supportLevels?.[i] || 1 });
    else missing.push(name);
  });
  const run = (list: SupportUse[]): UseResult => evaluate({ skill, level: g.level, supports: list }, a, set.rules);
  if (skill.types.includes('Attack')) return { ...base, status: 'attack', skill, supports, missing };
  return { ...base, status: 'ok', skill, supports, missing, result: run(supports), steps: supports.map((_, i) => run(supports.slice(0, i + 1)).perHit) };
}

// O7c: the main skill, unless it is an item skill or has no DPS: then the first gem damage skill the app can work out, with one line why.
// DX4: cries, heralds, curses and marks are never the damage skill; they work through the other skills.
const NOT_DAMAGE = ['Warcry', 'Herald', 'AppliesCurse', 'Mark'];
export interface DamagePick { use: MainUse; why: string }
export function damageUse(o: Offence | undefined, set: GemSet | null | undefined, a: Assumptions = { pack: DEFAULT_PACK, allProjectilesHit: false }): DamagePick {
  const main = mainSkillUse(o, set, a);
  const g = o?.groups[o.main - 1];
  const worked = main.status === 'ok' || main.status === 'attack';
  const noDps = !!o && Object.keys(o.stats).length > 0 && !['TotalDPS', 'CombinedDPS', 'FullDPS'].some((k) => (o.stats[k] ?? 0) > 0);
  // MS1: a skill picked in Show skill is worked out as it is, with no fall back to another skill.
  if (o?.pobMain !== undefined) return { use: main, why: `Showing ${main.name}: the skill picked in Show skill on the Main skill card.` };
  if (!o || !g || (worked && !g.source && !noDps)) return { use: main, why: '' };
  for (const [i, x] of o.groups.entries()) {
    if (i === o.main - 1 || !x.enabled || x.source || !x.name || !(o.weaponSet === 1 ? x.set1 : x.set2)) continue;
    const use = mainSkillUse({ ...o, main: i + 1 }, set, a);
    const types = use.skill?.types ?? [];
    const idle = use.status === 'ok' && !use.result?.perHit;
    const skip = idle || NOT_DAMAGE.some((t) => types.includes(t));
    if (!skip && (use.status === 'ok' || use.status === 'attack')) return { use, why: `Showing ${x.name}: your main skill in Path of Building (${g.name || 'none'}) has no DPS here, so this card uses the first damage skill the app can work out.` };
  }
  return { use: main, why: '' };
}

// O7c: the equipped weapon's numbers for the skill maths, or null when the weapon, its base or the rule pack is missing.
export function weaponOf(o: Offence | undefined, bases: ItemBase[], index: GameIndex | null, pack: MechanicsPack | null, patch?: string): WeaponStats | null {
  const w = o?.weapon;
  const base = w ? weaponBaseOf(bases, w.base) : null;
  return w && base && pack && index?.counts.weapons ? weaponStats(w, base, pack, patch) : null;
}

// Our own site's copy of the skill data. Never throws: no data is null.
export async function loadSkills(fetchFn: typeof fetch = fetch): Promise<SkillData | null> {
  try {
    const res = await fetchFn(`game/skills.json?ts=${Date.now()}`, { cache: 'no-store' });
    return res.ok ? parseSkills(await res.text()) : null;
  } catch {
    return null;
  }
}
