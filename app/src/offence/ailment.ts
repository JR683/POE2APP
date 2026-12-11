// DX5a: damage over time. A skill's own damage over time (Contagion), and the ignite, poison and bleeding its hits cause, with the
// rates and durations from the mechanics pack of the live patch and the chance from the enemy's ailment threshold (constants.json).
// Shown apart from hit DPS, never added into it. No screen yet (DX5b).
import { findRule } from '../defence/pack';
import type { MechanicsPack } from '../defence/types';
import type { ActiveEntry } from '../gemDataLib';
import { classifyStat } from '../gemRulesLib';
import type { GemRule } from '../gemRulesLib';
import type { HitType } from './supportMaths';
import { valueAt } from './supportMaths';
import type { UseResult } from './useModel';

export type AilmentKind = 'ignite' | 'poison' | 'bleed';
export interface AilmentRule {
  pct: number;
  sec: number;
  from: HitType[];
  type: HitType;
  stacks: number;
  ruleIds: string[];
}
export type AilmentRules = Record<AilmentKind, AilmentRule | null>;
export interface SkillDot {
  type: HitType;
  perSecond: number;
  sec: number;
}
export interface HitAilment {
  kind: AilmentKind;
  from: number;
  perSecond: number;
  sec: number;
  chance: number | null;
  uptime: number | null;
  expected: number | null;
}
export interface Burn {
  source: string;
  pctPerSec: number;
  asFire?: number; // ASH10: from 1.0, the share of the overkill (%) the ignite is worked out from
  threshold: number;
  note: string;
}
export interface Differ {
  what: string;
  app: number;
  pob: number;
  unit: string;
}
export interface DotResult {
  skill: SkillDot[];
  hits: HitAilment[];
  burn: Burn | null;
  differs: Differ[];
  expected: number;
  threshold: number | null;
}
export interface DotIn {
  r: UseResult;
  pack: MechanicsPack | null;
  game?: Record<string, number> | null;
  tables?: Record<string, number[]> | null;
  enemyLevel: number;
  chances?: Partial<Record<AilmentKind, number>>;
  burn?: Burn | null;
}

const DOT = /^base_(physical|fire|cold|lightning|chaos)_damage_to_deal_per_minute$/;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const KINDS: string[] = ['physical', 'fire', 'cold', 'lightning', 'chaos'];
function TYPES(s: unknown): HitType[] {
  return String(s ?? '')
    .split('+')
    .filter((x): x is HitType => KINDS.includes(x));
}

// The rate, duration and limit of each ailment for the pack's patch. A pack without the rule gives null (not worked out).
export function ailmentRules(pack: MechanicsPack | null): AilmentRules {
  const one = (k: AilmentKind, from: string, type: HitType): AilmentRule | null => {
    if (!pack) return null;
    const rate = findRule(pack, `${k}.rate`);
    const dur = findRule(pack, `${k}.duration`);
    const lim = findRule(pack, `${k}.stack_limit`);
    const pct = num(rate?.params?.pctPerSec);
    const sec = num(dur?.params?.sec) ?? num(dur?.params?.monsterSec);
    if (pct === null || sec === null) return null;
    const ids = [rate, dur, lim].filter((x) => !!x).map((x) => x!.id);
    const f = TYPES(rate?.params?.scalesFrom);
    return {
      pct,
      sec,
      from: f.length ? f : TYPES(from),
      type,
      stacks: num(lim?.params?.stacks) ?? 1,
      ruleIds: ids,
    };
  };
  return {
    ignite: one('ignite', 'fire', 'fire'),
    poison: one('poison', 'physical+chaos', 'chaos'),
    bleed: one('bleed', 'physical', 'physical'),
  };
}

// The enemy's ailment threshold at its level, from the monster table (the ends repeat).
export function thresholdAt(
  tables: Record<string, number[]> | null | undefined,
  level: number,
): number | null {
  const t = tables?.ailmentThreshold;
  if (!t || !t.length) return null;
  return t[Math.min(Math.max(Math.round(level), 1), t.length) - 1] ?? null;
}
// Ignite chance in % for one hit: the fire part of the hit against the threshold, times the game's multiplier, at most 100.
export function igniteChance(fire: number, threshold: number | null, mult: number | null): number | null {
  if (!threshold || mult === null || fire <= 0) return null;
  return Math.min(100, (fire / threshold) * mult);
}

// A skill's own damage over time from its stats (rules with effect dotBase), and its duration.
export function skillDot(sk: ActiveEntry, level: number, rules: GemRule[], set?: string): SkillDot[] {
  const s = sk.sets.find((x) => x.label === set) ?? sk.sets[0];
  const stats = s ? s.stats : [];
  const ms = stats.find((x) => x.stat === 'base_skill_effect_duration');
  const sec = ms ? valueAt(ms.values, level) / 1000 : 0;
  const out: SkillDot[] = [];
  for (const st of stats) {
    const m = DOT.exec(st.stat);
    if (m && classifyStat(rules, st.stat)?.effect === 'dotBase') {
      out.push({ type: m[1] as HitType, perSecond: valueAt(st.values, level) / 60, sec });
    }
  }
  return out;
}

// Where the pack for the live patch and Path of Building's own constants disagree (the PoB check says rule differs).
export function differs(rules: AilmentRules, game: Record<string, number> | null | undefined): Differ[] {
  if (!game) return [];
  const out: Differ[] = [];
  const add = (what: string, app: number | undefined, pob: number | undefined, unit: string): void => {
    if (app !== undefined && pob !== undefined && Math.abs(app - pob) > 1e-9)
      out.push({ what, app, pob, unit });
  };
  add('ignite lasts', rules.ignite?.sec, game.BaseIgniteDuration, 's');
  add(
    'ignite deals',
    rules.ignite?.pct,
    num(game.IgniteHitDamagePercentPerMinute) === null
      ? undefined
      : game.IgniteHitDamagePercentPerMinute / 60,
    '%',
  );
  add('poison lasts', rules.poison?.sec, game.BasePoisonDuration, 's');
  add(
    'poison deals',
    rules.poison?.pct,
    num(game.PoisonHitDamagePercentPerMinute) === null
      ? undefined
      : game.PoisonHitDamagePercentPerMinute / 60,
    '%',
  );
  add('bleeding lasts', rules.bleed?.sec, game.BaseBleedingDuration, 's');
  add(
    'bleeding deals',
    rules.bleed?.pct,
    num(game.BleedingHitDamagePercentPerMinute) === null
      ? undefined
      : game.BleedingHitDamagePercentPerMinute / 60,
    '%',
  );
  return out;
}

// Uptime of one instance: the chance a hit applies it times hits a second times its duration, at most 1.
function uptimeOf(chance: number, hitsPerSecond: number, sec: number): number {
  return Math.min(1, (chance / 100) * hitsPerSecond * sec);
}

// Everything over time for one skill use result. Only the strongest instance of each ailment counts (stack limit 1).
export function dotFor(i: DotIn): DotResult {
  const ar = ailmentRules(i.pack);
  const threshold = thresholdAt(i.tables, i.enemyLevel);
  const hps = i.r.usesPerSecond * i.r.hitsPerUse.one;
  const hits: HitAilment[] = [];
  for (const k of ['ignite', 'poison', 'bleed'] as AilmentKind[]) {
    const a = ar[k];
    if (!a) continue;
    const from = a.from.reduce((n, t) => n + (i.r.hitByType[t] ?? 0), 0);
    if (from <= 0) continue;
    const given = i.chances?.[k];
    const chance =
      k === 'ignite' ? igniteChance(from, threshold, num(i.game?.IgniteChanceMultiplier)) : (given ?? null);
    if (k !== 'ignite' && !given) continue;
    const perSecond = (from * a.pct) / 100;
    const uptime = chance === null ? null : uptimeOf(chance, hps, a.sec);
    hits.push({
      kind: k,
      from,
      perSecond,
      sec: a.sec,
      chance,
      uptime,
      expected: uptime === null ? null : perSecond * uptime,
    });
  }
  const skill = i.r.dot ?? [];
  const own = skill.reduce((n, d) => n + d.perSecond, 0);
  const expected = own + hits.reduce((n, h) => n + (h.expected ?? 0), 0);
  return { skill, hits, burn: i.burn ?? null, differs: differs(ar, i.game), expected, threshold };
}

// Poison and bleeding chance in % a hit, from the skill's and supports' stats (rules with effect ailmentChance), at most 100.
export function ailmentChances(
  stats: { stat: string; value: number }[],
  rules: GemRule[],
): Partial<Record<AilmentKind, number>> {
  const out: Partial<Record<AilmentKind, number>> = {};
  for (const st of stats) {
    const r = classifyStat(rules, st.stat);
    const k = r?.effect === 'ailmentChance' ? (r.params?.ailment as AilmentKind | undefined) : undefined;
    if (k) out[k] = Math.min(100, (out[k] ?? 0) + st.value);
  }
  return out;
}

// ASH10: from 1.0 Herald of Ash ignites as though it dealt a share of the overkill as fire: that share times the ignite rate of the rules file.
function asFireBurn(sk: ActiveEntry, level: number, ignitePct?: number | null): Burn | null {
  const stats = sk.sets.flatMap((s) => s.stats);
  const st = stats.find((x) => /overkill_damage_as_fire/.test(x.stat));
  if (st === undefined) return null;
  const th = stats.find((x) => /overkill_threshold/.test(x.stat));
  const share = valueAt(st.values, level);
  const pct = ignitePct ? Number(((share * ignitePct) / 100).toFixed(2)) : 0;
  const rate = ignitePct ? `${pct}% of the overkill a second` : 'the ignite rate is not in the rules file';
  return {
    source: sk.name,
    pctPerSec: pct,
    threshold: th ? valueAt(th.values, level) : 0,
    asFire: share,
    note: `ignites as though it dealt ${share}% of the overkill as fire, ${rate}: an ignite: does not stack with the ignite from your hit, the stronger one counts`,
  };
}
// Herald of Ash: a burn of part of the overkill, an ignite, so it never stacks with the hit's own ignite (the stronger counts).
export function heraldBurn(sk: ActiveEntry, level: number, rules: GemRule[], ignitePct?: number | null): Burn | null {
  const stats = sk.sets.flatMap((s) => s.stats);
  const st = stats.find((x) => classifyStat(rules, x.stat)?.effect === 'dotBase' && /overkill/.test(x.stat));
  if (!st) return asFireBurn(sk, level, ignitePct); // ASH10: the 1.0 stat
  const th = stats.find((x) => /overkill_threshold/.test(x.stat));
  const note = 'an ignite: does not stack with the ignite from your hit, the stronger one counts';
  return {
    source: sk.name,
    pctPerSec: valueAt(st.values, level) / 60,
    threshold: th ? valueAt(th.values, level) : 0,
    note,
  };
}
