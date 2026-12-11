// DX3a: what warcries and heralds do to your other skills, from the gem data and gem rules. No screen yet (DX4).
import type { ActiveEntry } from '../gemDataLib';
import { classifyStat, effectMath } from '../gemRulesLib';
import type { GemRule } from '../gemRulesLib';
import { HIT_TYPES, valueAt } from './supportMaths';
import type { HitType } from './supportMaths';
import type { PoolMods } from './modPool';
import { findSkill } from './curses';
import type { GemSet } from './gemLoader';
import type { Offence } from './skills';

export interface Range { min: number; max: number }
export type Ranges = Partial<Record<HitType, Range>>;
// pct of the hit gained as another type on skills with every type in needs, while empowered.
export interface Gain { source: string; type: HitType; pct: number; needs: string[]; empowers: number; cycle: number; pobCounts: boolean }
// One damage event (a corpse, a kill, a cycle): never added to DPS.
export interface EventPart {
  source: string;
  label: string;
  per: string;
  min: number;
  max: number;
  types: string;
  pobCounts: boolean;
  note: string;
}
export interface Aftershock { extra: number; condition: string; on: boolean; pobCounts: boolean }
export interface ProviderUse { source: string; cycle: number; empowers: number; gains: Gain[]; own: EventPart | null; events: EventPart[]; after: Aftershock | null; later: string[] }
export interface Ctx {
  rules: GemRule[]; power: number; weapon?: Ranges; corpsePower?: number; ticked?: string[];
  pool: (types: string[], attack: boolean) => PoolMods; // attack lines, or plain lines for a warcry hit
}

const DMG = /^(?:spell|secondary)_(minimum|maximum)_base_(physical|fire|cold|lightning|chaos)_damage$/;
const TO = /^active_skill_base_physical_damage_%_to_convert_to_(fire|cold|lightning)$/;

// Seconds from one cry to the next.
export function cycleSeconds(cooldown: number, recovery: number, cast: number): number {
  return cooldown > 0 ? cooldown / (1 + recovery / 100) + cast : 0;
}
// Attacks one cry empowers (as PoB does).
export function empowerCount(power: number, per: number, cap: number): number {
  return per > 0 ? Math.floor(Math.min(power, cap) / per) : 0;
}
// The share of the time an attack is empowered.
export function uptime(empowers: number, rate: number, cycle: number): number {
  return rate * cycle > 0 ? Math.min(1, empowers / (rate * cycle)) : 0;
}
// Percent of the base hit gained as each type, averaged over the cycle.
export function gainOn(gains: Gain[], types: string[], rate: number): Partial<Record<HitType, number>> {
  const out: Partial<Record<HitType, number>> = {};
  for (const g of gains) {
    if (!g.needs.every((n) => types.includes(n))) continue;
    out[g.type] = (out[g.type] ?? 0) + g.pct * uptime(g.empowers, rate, g.cycle);
  }
  return out;
}
// A skill's base damage stats at a level.
export function statRanges(sk: ActiveEntry, level: number): Ranges {
  const out: Ranges = {};
  for (const st of sk.sets[0]?.stats ?? []) {
    const m = DMG.exec(st.stat);
    if (!m) continue;
    const r = out[m[2] as HitType] ?? { min: 0, max: 0 };
    r[m[1] === 'minimum' ? 'min' : 'max'] = valueAt(st.values, level);
    out[m[2] as HitType] = r;
  }
  return out;
}
// The ranges with the pool's mods.
export function scaled(r: Ranges, pool: PoolMods): Range {
  const out = { min: 0, max: 0 };
  for (const t of HIT_TYPES) {
    const k = pool.more[t] * Math.max(0, 1 + pool.inc[t] / 100);
    out.min += (r[t]?.min ?? 0) * k;
    out.max += (r[t]?.max ?? 0) * k;
  }
  return out;
}
interface Ruled { r: GemRule; v: number }
function ruled(sk: ActiveEntry, level: number, rules: GemRule[], effect: string): Ruled[] {
  const out: Ruled[] = [];
  for (const st of sk.sets[0]?.stats ?? []) {
    const r = classifyStat(rules, st.stat);
    if (r && r.effect === effect) out.push({ r, v: valueAt(st.values, level) });
  }
  return out;
}
const counts = (r?: GemRule): boolean => r?.params?.pobCounts !== false;
// The damage types of a hit, for the screens (fire and cold).
const typesOf = (r: Ranges): string => {
  return HIT_TYPES.filter((t) => (r[t]?.max ?? 0) > 0).join(' and ');
};

function warcryInto(u: ProviderUse, sk: ActiveEntry, level: number, cdr: number, ctx: Ctx): void {
  const get = (effect: string): number => ruled(sk, level, ctx.rules, effect)[0]?.v ?? 0;
  u.cycle = cycleSeconds(valueAt(sk.levels.cooldown ?? 0, level), cdr, sk.castTime ?? 0);
  u.empowers = empowerCount(ctx.power, get('empowerPer'), get('empowerCap') || Infinity);
  for (const { r, v } of ruled(sk, level, ctx.rules, 'gainAs')) {
    const needs = String(r.params?.needs ?? '').split(',').filter(Boolean);
    u.gains.push({ source: sk.name, type: r.params?.type as HitType, pct: v, needs, empowers: u.empowers, cycle: u.cycle, pobCounts: counts(r) });
  }
  const hit = scaled(statRanges(sk, level), ctx.pool(sk.types, false));
  if (hit.max > 0) {
      const types = typesOf(statRanges(sk, level));
      u.own = { source: sk.name, label: sk.name, per: 'cycle', ...hit, types, pobCounts: true, note: '' };
    }
  const a = ruled(sk, level, ctx.rules, 'aftershock')[0];
  const condition = String(a?.r.params?.condition ?? '');
  if (a) u.after = { extra: a.v, condition, on: !!ctx.ticked?.includes(condition), pobCounts: counts(a.r) };
}

// Some of the physical hit becomes another type.
function convertPhys(r: Ranges, to: HitType, pct: number): void {
  const p = r.physical;
  if (!p) return;
  const k = Math.min(100, Math.max(0, pct)) / 100;
  const add = r[to] ?? { min: 0, max: 0 };
  r[to] = { min: add.min + p.min * k, max: add.max + p.max * k };
  r.physical = { min: p.min * (1 - k), max: p.max * (1 - k) };
}
// ASH10: a weapon hit times a multiplier, with the physical converted as the stats say.
function weaponRanges(stats: ActiveEntry['sets'][number]['stats'], mult: number, level: number, weapon: Ranges): Ranges {
  const r: Ranges = {};
  for (const t of HIT_TYPES) {
    const w = weapon[t];
    if (w) r[t] = { min: w.min * mult, max: w.max * mult };
  }
  for (const st of stats) {
    const m = TO.exec(st.stat);
    if (m) convertPhys(r, m[1] as HitType, valueAt(st.values, level));
  }
  return r;
}
// A herald that hits with your weapon: the weapon hit times its set's multiplier.
function heraldInto(u: ProviderUse, sk: ActiveEntry, level: number, ctx: Ctx): void {
  const set = sk.sets.find((s) => s.levels?.baseMultiplier !== undefined && s.flags.includes('attack'));
  if (!set || !ctx.weapon) {
    u.later.push(`${sk.name} is not worked out yet`);
    return;
  }
  const mult = valueAt(set.levels?.baseMultiplier ?? 0, level);
  const r: Ranges = {};
  for (const t of HIT_TYPES) {
    const w = ctx.weapon[t];
    if (w) r[t] = { min: w.min * mult, max: w.max * mult };
  }
  for (const st of set.stats) {
    const m = TO.exec(st.stat);
    if (m) convertPhys(r, m[1] as HitType, valueAt(st.values, level));
  }
  const hit = scaled(r, ctx.pool(sk.types, true));
  u.events.push({ source: sk.name, label: `${sk.name} ${set.label.toLowerCase()}`, per: 'kill or shatter', ...hit, types: typesOf(r), pobCounts: true, note: '' });
}
// A skill the gem grants (Combust): its own damage once for each corpse.
function partInto(u: ProviderUse, p: ActiveEntry, level: number, ctx: Ctx): void {
  const r = statRanges(p, level);
  // ASH10: from 1.0 Combust has no flat damage but a damage multiplier: it hits with your weapon, its physical converted as its stats say.
  const mult = p.sets[0]?.levels?.baseMultiplier ?? p.levels.baseMultiplier;
  const weaponPart = Object.keys(r).length === 0 && mult !== undefined;
  if (weaponPart && !ctx.weapon) {
    u.later.push(`${p.name} is not worked out yet (it needs your weapon's damage)`);
    return;
  }
  if (weaponPart && mult !== undefined && ctx.weapon) Object.assign(r, weaponRanges(p.sets[0]?.stats ?? [], valueAt(mult, level), level, ctx.weapon));
  if (Object.keys(r).length === 0) return;
  const mp = ruled(p, level, ctx.rules, 'morePerPower')[0];
  const power = ctx.corpsePower;
  const k = mp && power !== undefined ? effectMath('morePerPower', mp.v, power) : 1;
  const hit = scaled(r, ctx.pool(p.types, weaponPart)); // ASH10: a weapon part takes attack lines
  const note = mp && power === undefined ? `${mp.v}% more for each point of corpse power is not counted until the power is set` : '';
  u.events.push({ source: u.source, label: p.name, per: 'corpse', min: hit.min * k, max: hit.max * k, types: typesOf(r), pobCounts: counts(mp?.r), note });
}

// Cooldown recovery from the supports of a group, read through the rules.
function recoveryOf(g: Offence['groups'][number], set: GemSet): number {
  let n = 0;
  g.supports.forEach((name, i) => {
    const gem = set.gems?.gems.find((x) => x.id === g.supportIds?.[i]) ?? set.gems?.gems.find((x) => x.name === name && x.support);
    const sup = set.gems?.supports.find((s) => s.effect === gem?.effect);
    for (const st of sup?.stats ?? []) {
      if (classifyStat(set.rules, st.stat)?.effect === 'cooldownInc') n += valueAt(st.values, g.supportLevels?.[i] || 1);
    }
  });
  return n;
}
// Every other switched-on warcry and herald of the build, worked out.
export function providersFor(o: Offence, set: GemSet, ctx: Omit<Ctx, 'rules'>): ProviderUse[] {
  const out: ProviderUse[] = [];
  o.groups.forEach((g, i) => {
    if (i === o.main - 1 || !g.enabled || !(o.weaponSet === 1 ? g.set1 : g.set2)) return;
    const f = findSkill(set, g.gemId, g.name);
    if (!f || !(f.sk.types.includes('Warcry') || f.sk.types.includes('Herald'))) return;
    const parts = (set.skills?.skills ?? []).filter((s) => f.gem.parts?.includes(s.effect));
    out.push(providerUse(f.sk, g.level, recoveryOf(g, set), { ...ctx, rules: set.rules }, parts));
  });
  return out;
}

// One cry or herald. cdr: cooldown recovery from its supports. parts: skills its gem grants.
export function providerUse(sk: ActiveEntry, level: number, cdr: number, ctx: Ctx, parts: ActiveEntry[] = []): ProviderUse {
  const u: ProviderUse = { source: sk.name, cycle: 0, empowers: 0, gains: [], own: null, events: [], after: null, later: [] };
  if (sk.types.includes('Warcry')) warcryInto(u, sk, level, cdr, ctx);
  if (sk.types.includes('Herald')) heraldInto(u, sk, level, ctx);
  for (const p of parts) partInto(u, p, level, ctx);
  return u;
}
