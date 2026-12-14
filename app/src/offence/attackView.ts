// DX4: the damage card for a weapon attack: the weapon hit with flat added damage, what your other warcries add to it,
// and what the picked enemy takes. Plain data; OtherCards.tsx draws it. Supports on weapon attacks are not counted yet.
import { effectMath } from '../gemRulesLib';
import type { SkillData } from '../skillDataLib';
import { againstEnemy, cursesFor } from './curses';
import type { Vs } from './curses';
import { curseApplies } from './enemy';
import {
  DEFAULT_ENEMY,
  enemyId,
  enemyLine,
  enemyPower,
  enemyWord,
  normalPower,
  providersAt,
  shortName,
} from './enemyPick';
import type { Basis } from './enemyPick';
import { holdersOf, list } from './otherView';
import { pickAdded } from './modPool';
import { gainOn, uptime } from './providers';
import type { ProviderUse } from './providers';
import { AFTERSHOCK_TICK, supportRows } from './atkSupports';
import { attackTimeOf } from './skillMaths';
import { convertRanges } from './convert';
import { atkPick, timeText, treeRow } from './treeGear';
import type { OffHand } from './dualWield';
import { critOf, critRow, critText } from './crit';
import type { Crit } from './crit';
import { hitChanceOf, hitRow, hitTexts } from './hitChance';
import type { HitChance } from './hitChance';
import type { MainUse, SkillHit } from './skillMaths';
import { HIT_TYPES, sumSupports } from './supportMaths';
import type { Fx } from './supportsView';
import { DEFAULT_PACK, evaluate } from './useModel';
import type { UseResult } from './useModel';
import { fmt } from './view';
import type { Tile } from './view';
import { WEAPON_DMG } from './weapon';
import type { WeaponStats } from './weapon';

export type Scenario = 'one' | 'pack';
export interface AtkRow {
  gem: string;
  kind: string;
  sub: string;
  fx: Fx[];
  hit: string;
  off: boolean;
  tick?: { line: string; on: boolean };
  pob?: boolean;
}
export interface PickBtn {
  id: string;
  label: string;
  on: boolean;
}
export interface AttackView {
  result: UseResult;
  title: string;
  phase: string;
  sub: string;
  picks: PickBtn[];
  line: string;
  note: string;
  assume: string;
  rows: AtkRow[];
  others: AtkRow[];
  before: string;
  after: string;
  tiles: Tile[];
  notCounted: string;
  open: string[]; // HIT1: the supports not worked out yet, or not in the gem data
  maths: string[];
  crit?: Crit | null; // HIT3
  hit?: HitChance | null; // H4: null when every hit is counted as landing
}
export interface AtkIn {
  skills: SkillData | null;
  ws: WeaponStats | null;
  cls: string | null;
  critBonus?: number; // HIT3: from the rules for the patch; without it crits are not counted
  off?: OffHand | null; // O8c: the off hand weapon when dual wielding
}
interface Run {
  pu: ProviderUse[];
  gain: Partial<Record<(typeof HIT_TYPES)[number], number>>;
  r: UseResult;
}
interface X {
  b: Basis;
  types: string[];
  h: SkillHit;
  word: string;
  scenario: Scenario;
  cur: Run;
  power: number;
}

const DOT = ' \u00b7 ';
const DASH = '\u2014';
const n1 = (v: number): string => fmt(v, 1);
const sign = (v: number): string => (v < 0 ? '\u2212' : '+') + String(Number(Math.abs(v).toFixed(2)));
const kindOf = (b: Basis, name: string): string => {
  const types = b.set.skills?.skills.find((s) => s.name === name)?.types ?? [];
  return types.includes('Warcry') ? 'Warcry' : types.includes('Herald') ? 'Herald' : 'Skill';
};
const levelOf = (b: Basis, name: string): number => b.o.groups.find((g) => g.name === name)?.level ?? 0;
const typed = (by: UseResult['hitByType']): string => {
  return HIT_TYPES.filter((t) => (by[t] ?? 0) > 0)
    .map((t) => `${n1(by[t] ?? 0)} ${t}`)
    .join(' + ');
};

// The hit again for each aftershock.
function repeated(r: UseResult, k: number): UseResult {
  const hits = { one: r.hitsPerUse.one * k, pack: r.hitsPerUse.pack * k };
  const perUse = { one: r.perUse.one * k, pack: r.perUse.pack * k };
  return {
    ...r,
    hitsPerUse: hits,
    perUse,
    perSecond: { one: r.perSecond.one * k, pack: r.perSecond.pack * k },
  };
}
// What the picked enemy does to the hit, in words.
function vsWords(r: UseResult, v: Vs, word: string): string {
  const lost = (t: (typeof HIT_TYPES)[number]): number => {
    return Math.round((1 - (v.byType[t] ?? 0) / (r.hitByType[t] ?? 1)) * 100);
  };
  const ele = HIT_TYPES.filter((t) => t !== 'physical' && (r.hitByType[t] ?? 0) > 0);
  const parts = [`${n1(v.perSecond.one)} a second`];
  const same = ele.filter((t) => lost(t) === lost(ele[0]));
  const verb = lost(ele[0]) > 0 ? 'lose' : 'gain';
  if (ele.length && lost(ele[0]) !== 0)
    parts.push(`${list(same)} ${verb} ${Math.abs(lost(ele[0]))}% to resistance`);
  if ((r.hitByType.physical ?? 0) > 0 && lost('physical') > 0)
    parts.push(`physical loses ${lost('physical')}% to armour`);
  if (v.used.length) parts.push(`${list(v.used)} cut${v.used.length > 1 ? '' : 's'} it`);
  else if (v.skipped.length) parts.push(`your curses do not work on this ${word}`);
  return parts.join(DOT);
}

function gainRows(u: ProviderUse, x: X, skill: string[]): { rows: AtkRow[]; used: boolean } {
  const rows: AtkRow[] = [];
  let used = false;
  const sub = `level ${levelOf(x.b, u.source)} · from your other skills`;
  for (const g of u.gains) {
    const fits = g.needs.every((n) => skill.includes(n));
    const works = fits && u.empowers > 0;
    used = used || works;
    const up = uptime(u.empowers, x.h.rate, u.cycle);
    const every = up >= 1 ? 'on every use' : `on ${fmt(up * 100, 1)}% of uses`;
    const info = `empowered ${every} (${u.empowers} empowered attacks per cry, a cry every ${fmt(u.cycle, 2)} s)`;
    const who = x.scenario === 'pack' ? 'normal enemy' : x.word;
    const no = !fits
      ? `does not apply: needs a ${g.needs.join(' and ')} skill`
      : `empowers no attack: this ${who} has power ${x.power}`;
    const fx: Fx[] = works
      ? [
          { text: `+${g.pct}% gained as ${g.type}`, tone: 'more' },
          { text: info, tone: 'none' },
        ]
      : [{ text: no, tone: 'nc' }];
    rows.push({
      gem: u.source,
      kind: kindOf(x.b, u.source),
      sub,
      fx,
      hit: works ? n1(x.cur.r.perHit) : DASH,
      off: !works,
    });
  }
  return { rows, used };
}
function afterRow(u: ProviderUse, x: X): AtkRow | null {
  const a = u.after;
  if (!a) return null;
  const slam = x.types.includes('Slam');
  const state = a.on ? 'counted as another full hit' : 'off until ticked';
  const text = slam ? `+${a.extra} aftershock on slams, ${state}` : 'does not apply: needs a Slam skill';
  const sub = `level ${levelOf(x.b, u.source)} · from your other skills`;
  const tick = slam ? { line: a.condition, on: a.on } : undefined;
  return {
    gem: u.source,
    kind: kindOf(x.b, u.source),
    sub,
    fx: [{ text, tone: a.on && slam ? 'more' : 'nc' }],
    hit: DASH,
    off: !(a.on && slam),
    tick,
    pob: !a.pobCounts,
  };
}
function holderRows(x: X): AtkRow[] {
  const curses = cursesFor(x.b.o, x.b.set).curses;
  const e = x.b.enemy;
  return holdersOf(x.b, curses).map((h) => {
    const works = e ? h.held.filter((c) => curseApplies(e, c.cap)) : [];
    const names = list(h.held.map((c) => c.name));
    const caps = list(h.held.map((c) => String(c.cap)));
    const stop = `${h.held.length > 1 ? 'both stop' : 'it stops'} above enemy level ${caps}, and this ${x.word} is level ${e?.level ?? '?'}`;
    const text = works.length
      ? `${list(works.map((c) => c.name))} work on this ${x.word}`
      : `${names} do not work on this ${x.word}: ${stop}`;
    const sub = `level ${h.g.level} · holds ${names}`;
    return {
      gem: h.g.name,
      kind: 'Curse aura',
      sub,
      fx: [{ text, tone: works.length ? 'more' : 'nc' }],
      hit: DASH,
      off: true,
    } as AtkRow;
  });
}

export function attackView(use: MainUse, b: Basis, a: AtkIn, scenario: Scenario): AttackView | null {
  const skill = use.skill;
  const entry = a.skills?.skills.find((s) => s.name === use.name);
  if (use.status !== 'attack' || !skill || !entry || !a.ws || !a.cls || !entry.weapons.includes(a.cls))
    return null;
  const added = pickAdded(b.pool.lines, skill.types, 'attack', b.ticked);
  const at = attackTimeOf(skill, entry, use.level); // ATK10
  const addedMs = at.ms;
  const ctx = { lines: b.pool.lines, ticked: b.ticked, rules: b.set.rules, off: a.off };
  const dual = !!(a.off && entry.weapons.includes(a.off.cls));
  const pk = atkPick(use, entry, a.ws, ctx); // HIT2: the weapon, skill, supports, tree and gear
  const h = { ...pk.h, ranges: convertRanges(pk.h.ranges, pk.conv) }; // O8d: shown with the converted physical
  const ss = sumSupports(use.supports, skill.types, 'attack', b.set.rules); // H2-1: the crit supports count in the crit row
  const never = ss.noCrit;
  const cr = a.critBonus === undefined ? null : critOf(a.ws.critChance, pk.pool.critInc ?? 0, a.critBonus + (pk.pool.critAdd ?? 0), pk.pool.critBonus ?? 0, never, b.o.critWeak ?? 0, ss);
  const hc = hitChanceOf(b.level, b.o.stats.Dex, b.enemy?.evasion, pk.pool.acc ?? 0, pk.pool.accInc ?? 0); // H4
  const byType: Partial<Record<(typeof WEAPON_DMG)[number], number>> = {};
  for (const t of WEAPON_DMG) if (pk.h.ranges[t]) byType[t] = (pk.h.ranges[t]!.min + pk.h.ranges[t]!.max) / 2;
  const asm = { pack: DEFAULT_PACK, allProjectilesHit: false };
  const run = (gainAs = {}): UseResult => {
    return evaluate(
      { skill, level: use.level, supports: use.supports, weapon: { byType, rate: h.rate, final: true, conv: pk.conv }, pool: pk.pool, gainAs, crit: cr?.effect, hitChance: hc?.chance },
      asm,
      b.set.rules,
    );
  };
  const base = run();
  // HIT1: the hit after the first n supports, for the support rows.
  const hitAt = (n: number): number => {
    const first = use.supports.slice(0, n);
    return evaluate({ skill, level: use.level, supports: first, weapon: { byType, rate: h.rate, conv: pk.conv } }, asm, b.set.rules).perHit;
  };
  const aftOn = b.pick.ticks.includes(AFTERSHOCK_TICK); // HIT5
  const sup = supportRows(use, b.set.rules, hitAt, aftOn);
  const withPower = (power: number): Run => {
    const pu = providersAt(b, power);
    const gain = gainOn(
      pu.flatMap((u) => u.gains),
      skill.types,
      h.rate,
    );
    const aft = pu.find((u) => u.after?.on && skill.types.includes('Slam'))?.after;
    const r = run(gain);
    const k = (aft ? effectMath('aftershock', aft.extra, 1) : 1) + (aftOn ? sup.aftershock / 100 : 0); // HIT5: the chance of Aftershock II adds to the aftershocks
    return { pu, gain, r: k !== 1 ? repeated(r, k) : r };
  };
  const one = withPower(enemyPower(b));
  const cur = scenario === 'pack' ? withPower(normalPower(b.set)) : one;
  const word = b.enemy ? enemyWord(b.enemy) : 'enemy';
  const x: X = {
    b,
    types: skill.types,
    h,
    word,
    scenario,
    cur,
    power: scenario === 'pack' ? normalPower(b.set) : enemyPower(b),
  };
  const vs = b.enemy ? againstEnemy(one.r, b.enemy, cursesFor(b.o, b.set).curses, b.armourK) : null;
  const others: AtkRow[] = [];
  const names: string[] = [];
  for (const u of cur.pu) {
    const g = gainRows(u, x, skill.types);
    if (g.used) names.push(u.source);
    others.push(...g.rows);
    const after = afterRow(u, x);
    if (after) others.push(after);
  }
  others.push(...holderRows(x));
  const adds = Object.keys(added).length > 0;
  const ranges: Fx[] = WEAPON_DMG.filter((t) => h.ranges[t]).map((t) => ({
    text: `${t} ${fmt(h.ranges[t]!.min)}\u2013${fmt(h.ranges[t]!.max)}`,
    tone: 'hit',
  }));
  const sub1 = `level ${use.level}, skill data${adds ? ', with flat added damage' : ' and weapon'}${dual ? ', main and off hand averaged' : ''}`;
  const rows: AtkRow[] = [
    {
      gem: use.name,
      kind: '',
      sub: sub1,
      fx: [...ranges, { text: `avg ${n1(hitAt(0))}`, tone: 'none' }],
      hit: n1(hitAt(0)),
      off: false,
    },
  ];
  const sups = [...use.supports.map((x) => x.support.name), ...use.missing];
  // HIT1: one row for each support gem (atkSupports.ts).
  if (sups.length)
    rows.push(...sup.rows);
  rows.push(treeRow(pk, ctx, skill.types, base.hitByType, base.perHit / (cr?.effect ?? 1))); // HIT2
  if (cr) rows.push(critRow(cr, base.perHit));
  if (hc) rows.push(hitRow(hc, base.perHit));
  const key = scenario;
  const was = names.length ? `was ${n1(base.perSecond[key])} without ${list(names)}` : '';
  const hitSub =
    (cr && !cr.never ? `with ${fmt(cr.chance, 2)}% crits${DOT}` : '') +
    typed(cur.r.hitByType) + (names.length ? ` · was ${n1(base.perHit)} without ${list(names)}` : '');
  const held = h.rate < h.freeRate;
  const speed = `weapon ${fmt(a.ws.attackRate, 2)} a second${addedMs > 0 ? `, the skill adds ${fmt(addedMs / 1000, 2)} s to each attack${at.scales ? ' before attack speed' : ''}${at.minMs > 0 ? `, at least ${fmt(at.minMs / 1000, 2)} s a use` : ''}` : ''}, skill ${sign(h.speedMult)}%${pk.mod !== 1 ? `, supports, tree and gear ${sign(Number(((pk.mod - 1) * 100).toFixed(2)))}%` : ''}`;
  const second = [
    hc ? fmt(hc.chance) + '% of attacks hit' : '',
    was,
    scenario === 'pack'
      ? `pack of ${DEFAULT_PACK} · one enemy ${n1(one.r.perSecond.one)}`
      : 'before the enemy',
  ];
  const tiles: Tile[] = [
    { label: 'Hit (average)', value: n1(cur.r.perHit), sub: hitSub },
    {
      label: 'Uses a second',
      value: fmt(one.r.usesPerSecond, held ? 3 : 2),
      sub: held ? `held back by the ${fmt(h.cooldown)} s cooldown` : speed,
    },
    { label: 'Damage a second', value: n1(cur.r.perSecond[key]), sub: second.filter(Boolean).join(DOT) },
  ];
  if (vs) tiles.push({ label: `Against this ${word}`, value: n1(vs.perHit), sub: vsWords(one.r, vs, word) });
  const slamAfter = cur.pu.find((u) => u.after && !u.after.on && skill.types.includes('Slam'));
  const aftershock = slamAfter
    ? `${slamAfter.source}'s aftershock (off until you tick "${slamAfter.after?.condition}")`
    : '';
  const aftSup = sup.aftershock > 0 && !aftOn ? `${list(sup.aftershockFrom)}'s aftershock chance (off until you tick "${AFTERSHOCK_TICK}")` : '';
  const lost = vs && vs.skipped.length ? `${list(vs.skipped)} (do not work on this ${word})` : '';
  const unread = b.pool.lines.filter((l) => l.status === 'unknown').length; // HIT2
  const tree = unread ? `${unread} tree and gear lines not read yet (see Where the damage comes from)` : '';
  const notCounted = [sup.open.length ? 'supports not worked out yet (' + list(sup.open) + ')' : '', aftershock, aftSup, at.note, tree, cr ? '' : 'critical hits', hc ? '' : b.o.stats.Dex === undefined ? 'hit chance (import the build again to read Dexterity)' : 'hit chance (no enemy Evasion)', lost]
    .filter(Boolean)
    .join(DOT);
  const gains = Object.entries(cur.gain)
    .filter(([, p]) => (p ?? 0) > 0)
    .map(([t, p]) => `${fmt(p ?? 0, 1)}% of it as ${t}`);
  const maths = [
    `hit: ${n1(base.perHit)}${gains.length ? ` + ${gains.join(' + ')}` : ''} = ${n1(cur.r.perHit)}`,
  ];
  if (vs) maths.push(`against this ${word}: ${typed(vs.byType)} = ${n1(vs.perHit)}`);
  if (cr) maths.push(critText(cr));
  if (hc) maths.push(...hitTexts(hc), 'damage a second: ' + n1(cur.r.perSecond[key] / (hc.chance / 100)) + ' x ' + hc.chance + '% = ' + n1(cur.r.perSecond[key]));
  if (vs) maths.push(
      `${n1(vs.perHit)} \u00d7 ${fmt(one.r.hitsPerUse.one)} \u00d7 ${fmt(one.r.usesPerSecond, 3)} = ${n1(vs.perSecond.one)} a second`,
    );
  if (addedMs > 0 || pk.mod !== 1) {
    const time = `attacks a second: ${timeText(pk, a.ws.attackRate)}`;
    maths.splice(1, 0, time);
  }
  if (hc && vs) maths.push('against this ' + word + ' with the hit chance: ' + n1(vs.perSecond.one) + ' x ' + hc.chance + '% = ' + n1((vs.perSecond.one * hc.chance) / 100));
  const id = enemyId(b.set.dmg, b.pick.enemy);
  const said = `${shortName(id, b.set.dmg)} is ${id === DEFAULT_ENEMY ? 'the default you picked' : 'your pick'}.`;
  const own = shortName(b.set.dmg?.defaultEnemy ?? '', b.set.dmg).toLowerCase();
  const stamp = b.set.gems ? `patch ${b.set.gems.dataPatch ?? 'unknown'}` : 'unknown';
  return {
    title: `${use.name} worked out here`,
    phase: `level ${use.level}${DOT}Path of Building not asked`,
    sub: `Weapon attack: the weapon hit and attack rate, with its supports, the passive tree and gear. Each support gem has its own row. Gem numbers: ${stamp}.`,
    result: one.r,
    picks: (b.set.dmg?.enemies ?? []).map((r) => ({
      id: r.id,
      label: shortName(r.id, b.set.dmg),
      on: r.id === id,
    })),
    line: b.enemy ? enemyLine(b.enemy) : 'no enemy data',
    note: `${said} The choice is saved in this browser. Path of Building's own default is the ${own}.`,
    assume: `one enemy. For a pack, ${DEFAULT_PACK} normal enemies stand in every area, and each cry empowers by the power of one of them.`,
    rows,
    others,
    before: n1(base.perHit),
    after: n1(cur.r.perHit),
    tiles,
    notCounted,
    open: sup.open,
    maths,
    crit: cr,
    hit: hc,
  };
}
