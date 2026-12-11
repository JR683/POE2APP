// DX5b: the Damage over time card (approved mockup DMGEXT-C, right): a skill's own damage over time, the ignite, poison and
// bleeding of its hits with the chance against the picked enemy, Herald of Ash's burn, and where the live rules and Path of
// Building differ. Shown apart from hit DPS, never added into it. The numbers come from ailment.ts.
import type { MechanicsPack } from '../defence/types';
import { parseConstants } from '../minionDataLib';
import { ailmentChances, ailmentRules, dotFor, heraldBurn } from './ailment';
import type { AilmentKind, Differ, DotResult } from './ailment';
import { findSkill } from './curses';
import type { Basis } from './enemyPick';
import { valueAt } from './supportMaths';
import type { UseResult } from './useModel';
import { fmt } from './view';

export interface DotRow {
  source: string;
  sub: string;
  rule: string;
  value: string;
  valueSub: string;
  none: boolean;
}
export interface DotView {
  rows: DotRow[];
  differ: string;
  apart: string;
  expected: string;
}

const WORD: Record<AilmentKind, string> = { ignite: 'Ignite', poison: 'Poison', bleed: 'Bleeding' };
const TYPE_OF: Record<AilmentKind, string> = {
  ignite: 'fire',
  poison: 'physical and chaos',
  bleed: 'physical',
};
const n1 = (v: number): string => fmt(v, 1);
const WHILE: Record<AilmentKind, string> = {
  ignite: 'while ignited',
  poison: 'while poisoned',
  bleed: 'while bleeding',
};
const whileOf = (k: AilmentKind): string => WHILE[k];
const unit = (d: Differ, v: number): string => `${fmt(v, v % 1 ? 1 : 0)}${d.unit === 's' ? ' s' : '%'}`;
let consts: Promise<Record<string, number> | null> | null = null;

// Path of Building's own game constants from our constants.json (never a third-party call). Null when the file is missing.
export function loadPobConsts(fetchFn: typeof fetch = fetch): Promise<Record<string, number> | null> {
  consts ??= fetchFn('game/constants.json', { cache: 'no-cache' })
    .then(async (r) => (r.ok ? (parseConstants(await r.text())?.game ?? null) : null))
    .catch(() => null);
  return consts;
}

function and(xs: string[]): string {
  return xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs.join('');
}
function differText(ds: Differ[], patch: string): string {
  if (!ds.length) return '';
  const tail = (d: Differ): string => (d.unit === '%' ? ' a second' : '');
  const pob = and(ds.map((d) => `${d.what} ${unit(d, d.pob)}${tail(d)}`));
  const live = and(ds.map((d) => unit(d, d.app)));
  const why = 'The app follows the rules file for the live patch.';
  const check =
    'So damage over time cannot be checked against Path of Building until it catches up (rule differs); the check on the skill card compares hits only.';
  return `Path of Building's data says ${pob}; the ${patch} rules say ${live}. ${why} ${check}`;
}

// The card for the shown skill's result. Null when the skill has nothing over time and no fire, bleeding or poison.
export interface DotCtx {
  pack: MechanicsPack | null;
  game: Record<string, number> | null;
  tables?: Record<string, number[]> | null;
}
export function dotView(b: Basis, r: UseResult, name: string, c: DotCtx): DotView | null {
  const { pack, game } = c;
  const g = b.o.groups.find((x) => x.name === name);
  const sk = findSkill(b.set, g?.gemId, name)?.sk;
  const lv = g?.level ?? 1;
  const stats = (sk?.sets ?? [])
    .flatMap((s) => s.stats)
    .map((s) => ({ stat: s.stat, value: valueAt(s.values, lv) }));
  const ash = b.o.groups.find((x) => x.enabled && x.name === 'Herald of Ash');
  const ashSk = ash ? findSkill(b.set, ash.gemId, ash.name)?.sk : null;
  const burn = ash && ashSk ? heraldBurn(ashSk, ash.level, b.set.rules, ailmentRules(pack).ignite?.pct) : null; // ASH10: the rate for 1.0
  const level = b.enemy?.level ?? 80;
  const d: DotResult = dotFor({
    r,
    pack,
    game,
    tables: c.tables ?? null,
    enemyLevel: level,
    chances: ailmentChances(stats, b.set.rules),
    burn,
  });
  return d.skill.length || d.hits.length || d.burn ? build(d, r, name, lv, level, c) : null;
}

function build(d: DotResult, r: UseResult, name: string, lv: number, level: number, c: DotCtx): DotView {
  const pack = c.pack;
  const mult = c.game?.IgniteChanceMultiplier;
  const rows: DotRow[] = [];
  for (const s of d.skill) {
    const rule = `${fmt(s.perSecond * 60)} ${s.type} a minute for ${fmt(s.sec, s.sec % 1 ? 1 : 0)} s`;
    rows.push({
      source: name,
      sub: `${r.kind}, level ${lv}`,
      rule,
      value: n1(s.perSecond),
      valueSub: '',
      none: false,
    });
  }
  const ar = ailmentRules(pack);
  for (const h of d.hits) {
    const a = ar[h.kind];
    const rule = `${fmt(a?.pct ?? 0)}% of the ${TYPE_OF[h.kind]} hit a second, only the strongest ${WORD[h.kind].toLowerCase()} counts`;
    const sub = `its ${TYPE_OF[h.kind]}, ${n1(h.from)} a hit`;
    const valueSub = whileOf(h.kind);
    rows.push({
      source: `${WORD[h.kind]} from ${name}`,
      sub,
      rule,
      value: n1(h.perSecond),
      valueSub,
      none: false,
    });
    if (h.kind === 'ignite') {
      const th = d.threshold === null ? 'not known' : fmt(d.threshold);
      const value = h.chance === null ? '\u2014' : `${n1(h.chance)}% a hit`;
      const ruleC = `fire hit \u00f7 enemy ailment threshold (${th}) \u00d7 ${mult ?? 'the ignite chance multiplier'}`;
      rows.push({
        source: 'Ignite chance',
        sub: `enemy level ${level}`,
        rule: ruleC,
        value,
        valueSub: '',
        none: false,
      });
    }
  }
  if (d.burn) {
    rows.push({
      source: `${d.burn.source} burn`,
      sub: 'is an ignite',
      rule: d.burn.note,
      value: '\u2014',
      valueSub: '',
      none: false,
    });
  }
  const kinds = new Set(d.hits.map((h) => h.kind));
  if (!kinds.has('bleed') && !kinds.has('poison')) {
    rows.push({
      source: 'Bleeding, poison',
      sub: '',
      rule: 'no bleed or poison chance on your gems',
      value: '\u2014',
      valueSub: '',
      none: true,
    });
  }
  const ig = d.hits.map(
    (h) => `${h.kind === 'bleed' ? 'bleeding' : h.kind} ${n1(h.perSecond)} ${whileOf(h.kind)}`,
  );
  const own = d.skill.map((s) => `${name} ${n1(s.perSecond)}`);
  const parts = [...own, ...ig].map((x) => ` + ${x}`).join('');
  const apart = `Shown apart from hit DPS, never added in silently: hits ${n1(r.perSecond.one)}${parts}.`;
  const ex = fmt(d.expected, d.expected < 1 ? 2 : 1);
  const expected =
    d.expected > 0 ? `Expected on average, with the chances above: ${ex} a second over time.` : '';
  return { rows, differ: differText(d.differs, pack?.patch ?? 'live'), apart, expected };
}
