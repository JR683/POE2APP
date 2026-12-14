// O6d: what the Offence tab's supports card shows (approved mockup O6-A: a ledger, one row per gem), as plain data. SupportsCard.tsx draws it.
// Every number comes from mainSkillUse (skillMaths.ts) and the gem data; nothing here is typed in.
import type { Confidence } from '../defence/types';
import { CONF_LABEL } from '../defenceUi';
import type { GemRule } from '../gemRulesLib';
import type { GemSet } from './gemLoader';
import type { MainUse } from './skillMaths';
import { valueAt } from './supportMaths';
import { fmt } from './view';
import type { Tile } from './view';

export type Scenario = 'one' | 'pack';
export type FxTone = 'more' | 'less' | 'hit' | 'speed' | 'none' | 'nc';
export interface Fx { text: string; tone: FxTone }
export interface LedgerRow { gem: string; sub: string; fx: Fx[]; hit: string; off: boolean }
export interface SupportsView { show: boolean; title: string; phase: string; sub: string; conf: Confidence; chip: string; rows: LedgerRow[]; total: string; tiles: Tile[]; notCounted: string; maths: string[] }

const X = ' \u00d7 ';
const DOT = ' \u00b7 ';
const DASH = '\u2014';
const tidy = (v: number): string => String(Number(v.toPrecision(10)));
const signed = (v: number): string => (v < 0 ? '\u2212' + tidy(-v) : '+' + tidy(v));
const n1 = (v: number): string => fmt(v, v >= 1000 ? 0 : 1);
const plural = (v: number, word: string): string => `${fmt(v)} ${word}${v === 1 ? '' : 's'}`;
const short = (stat: string): string => stat.replace(/^support_/, '').replace(/_\+?%?(_final)?$/, '').replace(/_/g, ' ').slice(0, 40);

function scopeOf(r: GemRule): string {
  if (r.params?.use === 'spell') return 'spell ';
  const t = r.params?.types;
  if (typeof t !== 'string') return '';
  return (t === 'fire,cold,lightning' ? 'elemental' : t === 'physical,fire,cold,lightning' ? 'non-chaos' : t.split(',').join(' and ')) + ' ';
}
// One chip for one counted stat, in the words of the mockup.
export function fxOf(r: GemRule, v: number, speed: string): Fx {
  if (r.effect === 'more') return { text: `${signed(v)}% more ${scopeOf(r)}damage`, tone: v < 0 ? 'less' : 'more' };
  if (r.effect === 'inc') return { text: `${signed(v)}% increased ${scopeOf(r)}damage`, tone: v < 0 ? 'less' : 'more' };
  if (r.effect === 'speedInc') return { text: `${signed(v)}% ${speed} speed`, tone: 'speed' };
  if (r.effect === 'speedMore') return { text: `${signed(v)}% more ${speed} speed`, tone: 'speed' };
  if (r.effect === 'projectiles') return { text: `+${plural(v, 'projectile')}`, tone: 'hit' };
  if (r.effect === 'chains') return { text: `+${plural(v, 'chain')}`, tone: 'hit' };
  if (r.effect === 'extraArea') return { text: `+${plural(2 * v, 'area')} (one each side)`, tone: 'hit' };
  if (r.effect === 'extraUse') return { text: `cast ${plural(v, 'more time')}`, tone: 'hit' };
  if (r.effect === 'noCrit') return { text: 'cannot crit', tone: 'nc' };
  if (r.effect === 'noDamage') return { text: `deals no ${scopeOf(r)}damage`, tone: 'less' };
  if (r.effect === 'penetrate') return { text: `penetrates ${tidy(v)}% ${scopeOf(r)}resistance`, tone: 'more' };
  if (r.effect === 'gainAs') return { text: tidy(v) + '% of the base hit gained as ' + String(r.params?.type ?? 'extra') + ' damage', tone: 'more' };
  if (r.effect === 'critChanceMore') return { text: signed(v) + '% more critical hit chance', tone: v < 0 ? 'less' : 'more' }; // H2-1
  if (r.effect === 'critMultiMore') return { text: signed(v) + '% more critical damage bonus', tone: v < 0 ? 'less' : 'more' };
  if (r.effect === 'critMultiAdd') return { text: signed(v) + '% to critical damage bonus', tone: v < 0 ? 'less' : 'more' };
  if (r.effect === 'chainMore') return { text: signed(v) + '% more damage after chaining', tone: v < 0 ? 'less' : 'more' };
  return { text: 'not counted: critical hits', tone: 'nc' };
}

export function buildSupportsView(use: MainUse, set: GemSet | null | undefined, scenario: Scenario = 'one'): SupportsView {
  const r = use.result;
  const skill = use.skill;
  const none: SupportsView = { show: false, title: '', phase: '', sub: '', conf: 'unverified', chip: CONF_LABEL.unverified, rows: [], total: '', tiles: [], notCounted: '', maths: [] };
  if (use.status !== 'ok' || !r || !skill) return none;
  const rules = set?.rules ?? [];
  const speed = r.kind === 'spell' ? 'cast' : 'attack';
  const s0 = skill.sets[0];
  const ranges: Fx[] = [];
  for (const st of s0 ? s0.stats : []) {
    const m = /^(?:spell|secondary)_minimum_base_(\w+)_damage$/.exec(st.stat);
    const hi = m && s0.stats.find((x) => x.stat === st.stat.replace('minimum', 'maximum'));
    if (m && hi) ranges.push({ text: `${m[1]} ${fmt(valueAt(st.values, use.level))}\u2013${fmt(valueAt(hi.values, use.level))}`, tone: 'hit' });
  }
  const rows: LedgerRow[] = [{ gem: skill.name, sub: `level ${use.level}, skill data`, fx: [...ranges, { text: `avg ${n1(r.baseHit)}`, tone: 'none' }], hit: n1(r.baseHit), off: false }];
  use.supports.forEach(({ support, level }, i) => {
    const mine = r.factors.filter((f) => f.source === support.name);
    const fx = mine.map((f) => {
      const rule = rules.find((x) => x.id === f.ruleId);
      return rule ? fxOf(rule, f.value, speed) : { text: f.name, tone: 'none' as FxTone };
    });
    const nc = r.notCounted.filter((n) => n.source === support.name && !mine.some((f) => f.name === n.stat));
    fx.push(...nc.map((n) => ({ text: `not counted: ${short(n.stat)}`, tone: 'nc' as FxTone })));
    const counted = mine.some((f) => f.kind !== 'later' && f.kind !== 'crit'); // H2-1: this card is before critical hits
    const onlySpeed = counted && mine.every((f) => f.kind !== 'perHit' && f.kind !== 'gain');
    if (fx.length === 0) fx.push({ text: 'no damage effect', tone: 'none' });
    rows.push({ gem: support.name, sub: `support, level ${level}${onlySpeed ? DOT + 'speed or hits only' : ''}`, fx, hit: counted ? n1(use.steps[i] ?? r.perHit) + (onlySpeed ? ' / hit' : '') : DASH, off: !counted });
  });
  for (const name of r.notFitting) {
    const i = rows.findIndex((x) => x.gem === name);
    if (i > 0) rows[i] = { ...rows[i], fx: [{ text: 'does not fit this skill', tone: 'nc' }], hit: DASH, off: true };
  }
  for (const name of use.missing) rows.push({ gem: name, sub: 'support', fx: [{ text: 'not in the gem data', tone: 'nc' }], hit: DASH, off: true });

  const hitParts = [n1(r.baseHit), ...r.factors.filter((f) => f.kind === 'perHit').map((f) => fmt(1 + f.value / 100, 2))];
  const gainBits = r.factors.filter((f) => f.kind === 'gain').map((f) => tidy(f.value) + '% gained as ' + String(rules.find((x) => x.id === f.ruleId)?.params?.type ?? 'extra'));
  const gainTxt = gainBits.length ? ' (with ' + gainBits.join(', ') + ')' : '';
  const hitText = hitParts.length > 1 ? hitParts.join(X) + gainTxt : gainBits.length ? n1(r.baseHit) + gainTxt : 'no support changes the hit';
  const baseRate = skill.castTime && skill.castTime > 0 ? 1 / skill.castTime : 0;
  const speedInc = r.factors.filter((f) => f.kind === 'rate' && rules.find((x) => x.id === f.ruleId)?.effect === 'speedInc').reduce((t, f) => t + f.value, 0);
  const speedMore = r.factors.filter((f) => f.kind === 'rate' && rules.find((x) => x.id === f.ruleId)?.effect === 'speedMore').map((f) => fmt(1 + f.value / 100, 2));
  const rateText = [`${fmt(baseRate, 2)} ${speed}`, ...(speedInc ? [`(1 + ${tidy(speedInc)}%)`] : []), ...speedMore].join(X);
  const pack = r.assumptions.pack;
  const big = scenario === 'pack' ? r.perSecond.pack : r.perSecond.one;
  const tiles: Tile[] = [
    { label: 'Hit (average)', value: n1(r.perHit), sub: hitText },
    { label: 'Hits per use', value: `${fmt(r.hitsPerUse.one)} / ${fmt(r.hitsPerUse.pack)}`, sub: `one enemy / pack of ${pack} per area${r.repeats > 1 ? `, ${r.repeats} casts` : ''}` },
    { label: 'Uses a second', value: fmt(r.usesPerSecond, 2), sub: rateText },
    { label: 'Damage a second', value: n1(big), sub: scenario === 'pack' ? `pack of ${pack}${DOT}one enemy ${n1(r.perSecond.one)}` : `one enemy${DOT}pack ${fmt(r.perSecond.pack)}` },
  ];
  const notCounted = [
    ...r.notCounted.filter((n) => !/^critical/.test(n.reason)).map((n) => `${n.source} (${short(n.stat)})`),
    ...r.notFitting.map((n) => `${n} (does not fit this skill)`), ...use.missing.map((n) => `${n} (not in the gem data)`),
    'critical hits, passive tree and gear (see Where the damage comes from)', 'enemy resistances',
  ].join(DOT);
  const stamp = set?.gems ? `patch ${set.gems.dataPatch ?? 'unknown'}${set.gems.commit ? `, commit ${set.gems.commit.slice(0, 7)}` : ''}` : 'unknown';
  const conf: Confidence = r.confidence ?? 'unverified';
  return {
    show: true, title: `${skill.name} worked out here`, phase: `level ${use.level}${DOT}Path of Building not asked`,
    sub: `Weapon-free spell: damage from the game's skill data at gem level ${use.level}. Gem numbers: ${stamp}.`, conf, chip: CONF_LABEL[conf], rows, total: n1(r.perHit), tiles, notCounted,
    maths: [
      `${hitText === 'no support changes the hit' ? n1(r.baseHit) : hitText} = ${n1(r.perHit)}`,
      `hits: one enemy ${fmt(r.hitsPerUse.one)}; pack ${fmt(r.hitsPerUse.pack)} (${pack} enemies in every area)`,
      `one enemy: ${n1(r.perHit)}${X}${fmt(r.hitsPerUse.one)}${X}${fmt(r.usesPerSecond, 2)} = ${n1(r.perSecond.one)}`,
      `pack: ${n1(r.perHit)}${X}${fmt(r.hitsPerUse.pack)}${X}${fmt(r.usesPerSecond, 2)} = ${fmt(r.perSecond.pack, 1)}`,
    ],
  };
}
