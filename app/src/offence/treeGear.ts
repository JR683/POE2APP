// HIT2: a weapon attack with its tree and gear lines. Speed as Path of Building: 1 / (base time / round((1 + increased) x more, 2) + added time).
import type { GemRule } from '../gemRulesLib';
import type { SkillEntry } from '../skillDataLib';
import type { AtkRow } from './attackView';
import { lineUsed, pickAdded, pickPool } from './modPool';
import type { PoolLine, PoolMods } from './modPool';
import { attackTimeOf, skillHit } from './skillMaths';
import { convOf } from './convert';
import type { Conv } from './convert';
import { DUAL_LESS, dualHit, skillStat, speedOf } from './dualWield';
import type { OffHand } from './dualWield';
import type { MainUse, SkillHit } from './skillMaths';
import { HIT_TYPES, sumSupports } from './supportMaths';
import type { HitType } from './supportMaths';
import { evaluate } from './useModel';
import type { Assumptions, UseResult } from './useModel';
import { fmt } from './view';
import type { WeaponStats } from './weapon';

export interface AtkPick {
  pool: PoolMods;
  h: SkillHit;
  mod: number;
  ms: number;
  byType: Partial<Record<HitType, number>>;
  conv: Conv; // O8d: physical turned into other types
  dual?: { main: number; off: number }; // O8d: both hands' attack rates
}
interface Ctx {
  lines: PoolLine[];
  ticked: string[];
  rules: GemRule[];
  off?: OffHand | null; // O8c: the off hand weapon when dual wielding
}

// Path of Building rounds the speed multiplier to two places before it uses it.
export const speedMod = (inc: number, more: number): number => Math.round((1 + inc / 100) * more * 100) / 100;

// on = false leaves the tree and gear out: the weapon, the skill and the supports alone.
export function atkPick(use: MainUse, e: SkillEntry, ws: WeaponStats, c: Ctx, on = true): AtkPick {
  const types = use.skill?.types ?? [];
  const pool = pickPool(on ? c.lines : [], types, 'attack', c.ticked);
  const added = on ? pickAdded(c.lines, types, 'attack', c.ticked) : {};
  const sum = sumSupports(use.supports, types, 'attack', c.rules);
  const mod = speedMod(sum.speedInc + pool.speedInc, sum.speedMore);
  const lv = use.level + (pool.level ?? 0); // H1-2: gem level lines on the tree and gear
  const at = attackTimeOf(use.skill, e, lv); // ATK10
  const ms = at.ms;
  const e2 = { ...e, speed: speedOf(use.skill, e, lv) }; // O8c: the gem data's own more attack speed
  const hm = skillHit(e2, lv, ws, added, at, mod);
  const off = c.off && e.weapons.includes(c.off.cls) ? c.off : null;
  const less = skillStat(use.skill, e.part, DUAL_LESS, lv);
  const ho = off ? skillHit(e2, lv, off.ws, added, at, mod) : null;
  const h = ho ? dualHit(hm, ho, less) : hm;
  const byType: AtkPick['byType'] = {};
  for (const t of HIT_TYPES) if (h.ranges[t]) byType[t] = (h.ranges[t]!.min + h.ranges[t]!.max) / 2;
  const conv = convOf(use.skill, e.part, use.level);
  return { pool, h, mod, ms, byType, conv, ...(ho ? { dual: { main: hm.freeRate, off: ho.freeRate } } : {}) };
}

// The use model for one pick: its rate is final (the speed lines are already in it).
export function atkRun(use: MainUse, p: AtkPick, rules: GemRule[], asm: Assumptions): UseResult {
  const weapon = { byType: p.byType, rate: p.h.rate, final: true, conv: p.conv };
  return evaluate(
    { skill: use.skill!, level: use.level, supports: use.supports, weapon, pool: p.pool },
    asm,
    rules,
  );
}

const pct = (v: number): string => (v < 0 ? '\u2212' : '+') + String(Number(Math.abs(v).toFixed(1))) + '%';
// The "Passive tree and gear" row of the attack card (mockup HIT-A): what the lines add to this hit.
export function treeRow(
  p: AtkPick,
  c: Ctx,
  types: string[],
  by: Partial<Record<HitType, number>>,
  hit: number,
): AtkRow {
  const total = HIT_TYPES.reduce((t, k) => t + (by[k] ?? 0), 0) || 1;
  const share = (t: HitType): number => (by[t] ?? 0) / total;
  const inc = HIT_TYPES.reduce((n, t) => n + share(t) * p.pool.inc[t], 0);
  const more = HIT_TYPES.reduce((n, t) => n + share(t) * p.pool.more[t], 0);
  const used = c.lines.filter((l) => lineUsed(l, types, 'attack', c.ticked));
  const open = c.lines.filter(
    (l) => l.status === 'condition' && lineUsed({ ...l, status: 'counted' }, types, 'attack', []),
  );
  const cond = new Set(open.filter((l) => !c.ticked.includes(l.line)).map((l) => l.line));
  const fx: AtkRow['fx'] = [];
  if (inc) fx.push({ text: `${pct(inc)} increased damage`, tone: 'more' });
  if (more !== 1) fx.push({ text: `\u00d7${String(Number(more.toFixed(3)))} more damage`, tone: 'more' });
  if (p.pool.speedInc) fx.push({ text: `${pct(p.pool.speedInc)} attack speed`, tone: 'speed' });
  for (const g of p.pool.gain ?? []) fx.push({ text: `${pct(g.pct)} gained as ${g.to}`, tone: 'more' }); // H1-1
  for (const t of HIT_TYPES) if (p.pool.pen?.[t]) fx.push({ text: `${String(p.pool.pen[t])}% ${t} penetration (against the enemy)`, tone: 'more' });
  if (p.pool.level) fx.push({ text: `${p.pool.level > 0 ? '+' : ''}${String(p.pool.level)} to the skill gem level`, tone: 'more' }); // H1-2
  if (!fx.length) fx.push({ text: 'no tree or gear line changes this hit', tone: 'none' });
  const sub = `${used.length} lines counted \u00b7 ${cond.size} need a condition`;
  return { gem: 'Passive tree and gear', kind: '', sub, fx, hit: fmt(hit, 1), off: false };
}

// The attack-rate line of the maths: the same sum Path of Building does.
// ATK10: 1.0 Added Attack Time goes on the weapon's time before attack speed; a minimum use time caps the rate.
function scaledTime(p: AtkPick, rate: number): string {
  const s = 1 + p.h.speedMult / 100;
  const w = s === 1 ? fmt(rate, 2) : `(${fmt(rate, 2)} \u00d7 ${fmt(s, 2)})`;
  const sum = p.ms > 0 ? `(1 / ${w} + ${fmt(p.ms / 1000, 2)})` : `(1 / ${w})`;
  const lead = `${p.mod === 1 ? '1' : fmt(p.mod, 2)} / ${sum}`;
  const min = p.h.minMs ?? 0;
  const cap = min > 0 && p.h.freeRate >= 1000 / min - 1e-9 ? `, at most 1 / ${fmt(min / 1000, 2)}` : '';
  return `${lead}${cap} = ${fmt(p.h.freeRate, 3)}`;
}
export function timeText(p: AtkPick, rate: number): string {
  if (p.dual) return `2 / (1 / ${fmt(p.dual.main, 2)} + 1 / ${fmt(p.dual.off, 2)}) x 1.30 (dual wielding) = ${fmt(p.h.freeRate, 3)}`; // O8d
  const f = (1 + p.h.speedMult / 100) * p.mod;
  const r = f === 1 ? fmt(rate, 2) : `${fmt(rate, 2)} \u00d7 ${fmt(f, 2)}`;
  if ((p.ms > 0 && p.h.scales) || (p.h.minMs ?? 0) > 0) return scaledTime(p, rate);
  if (p.ms > 0)
    return `1 / (1 / ${f === 1 ? r : `(${r})`} + ${fmt(p.ms / 1000, 2)}) = ${fmt(p.h.freeRate, 3)}`;
  return `${r} = ${fmt(p.h.freeRate, 3)}`;
}
