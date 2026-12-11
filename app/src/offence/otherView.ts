// DX4: the "Your other skills" card: what your warcries, heralds and curses do, against the picked enemy. Plain data; OtherCards.tsx
// draws it. The same facts, short, go to the Build Planner rows (kindStats). Event damage (a shatter, a corpse) is never made a rate.
import { cursesFor } from './curses';
import type { Curse } from './curses';
import { curseApplies } from './enemy';
import { enemyPower, enemyWord, providersAt } from './enemyPick';
import type { Basis } from './enemyPick';
import { gainOn } from './providers';
import type { EventPart, ProviderUse } from './providers';
import type { OffenceSkill } from './skills';
import type { Fx } from './supportsView';
import { fmt } from './view';

export interface OtherRow {
  gem: string;
  kind: string;
  sub: string;
  own: string;
  when: string;
  dmg: string;
  counted: Fx;
  pob: boolean;
}
export interface CurseRow {
  gem: string;
  sub: string;
  what: string;
  cap: string;
  status: Fx;
  extra: string;
  off: boolean;
}
export interface OtherView {
  show: boolean;
  sub: string;
  rows: OtherRow[];
  legend: string;
  curses: CurseRow[];
  cursesNote: string;
}
export interface KindStats {
  summary: string;
  rows: { label: string; value: string; sub: string }[];
  basis: string;
}
export interface Holder {
  g: OffenceSkill;
  held: Curse[];
}

const DASH = '\u2013';
const DOT = ' \u00b7 ';
const n1 = (v: number): string => fmt(v, 1);
const big = (v: number): string => fmt(v, v >= 100 ? 0 : 1);
const range = (e: { min: number; max: number }): string => `${big(e.min)}${DASH}${big(e.max)}`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const list = (xs: string[]): string => {
  return xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : (xs[0] ?? '');
};
const WHEN: Record<string, string> = { corpse: 'per corpse', 'kill or shatter': 'per shattered enemy' };
const EACH: Record<string, string> = { corpse: 'per corpse', 'kill or shatter': 'per shatter' };
const ok: Fx = { text: 'counted', tone: 'more' };
const later = (l: string): Fx => ({
  text: l.includes('not worked out') ? 'not worked out yet' : l,
  tone: 'nc',
});

const levelOf = (b: Basis, name: string): number => b.o.groups.find((g) => g.name === name)?.level ?? 0;
const kindOf = (b: Basis, name: string): string => {
  const types = b.set.skills?.skills.find((s) => s.name === name)?.types ?? [];
  return types.includes('Warcry') ? 'Warcry' : types.includes('Herald') ? 'Herald' : 'Skill';
};
// The socket groups that hold curses (Blasphemy), with the curses they hold.
export function holdersOf(b: Basis, curses: Curse[]): Holder[] {
  const out: Holder[] = [];
  for (const g of b.o.groups) {
    const held = curses.filter((c) => (g.extras ?? []).some((x) => x.name === c.name));
    if (g.enabled && held.length) out.push({ g, held });
  }
  return out;
}

function eventRow(u: ProviderUse, e: EventPart, b: Basis): OtherRow {
  const mine = e.label.startsWith(u.source);
  const level = levelOf(b, u.source);
  const note = e.note ? `; ${e.note}` : '';
  return {
    gem: mine ? u.source : e.label,
    kind: kindOf(b, u.source),
    sub: mine ? `level ${level}` : `${u.source}, level ${level}`,
    own: `${range(e)} ${e.types}`,
    when: (WHEN[e.per] ?? `per ${e.per}`) + note,
    dmg: EACH[e.per] ?? 'per event',
    counted: ok,
    pob: !e.pobCounts,
  };
}
function rowsOf(u: ProviderUse, b: Basis): OtherRow[] {
  const out: OtherRow[] = [];
  const kind = kindOf(b, u.source);
  const sub = `level ${levelOf(b, u.source)}`;
  if (u.own) {
    const rate = (u.own.min + u.own.max) / 2 / u.cycle;
    out.push({
      gem: u.source,
      kind,
      sub,
      own: `${range(u.own)} ${u.own.types}`,
      when: `once every ${fmt(u.cycle, 2)} s`,
      dmg: `${n1(rate)} a second`,
      counted: ok,
      pob: false,
    });
  }
  for (const e of u.events) out.push(eventRow(u, e, b));
  for (const l of u.later)
    out.push({
      gem: u.source,
      kind,
      sub,
      own: '\u2014',
      when: '\u2014',
      dmg: '\u2014',
      counted: later(l),
      pob: false,
    });
  return out;
}

const plain = (stat: string): string => (/fragility/i.test(stat) ? 'Fragility' : stat.replace(/_/g, ' '));
// What one curse does, in words.
export function curseWhat(c: Curse, holder: string): string {
  const out: string[] = [];
  if (c.armour > 0) {
    const was = c.more !== 1 ? ` (${fmt(c.armour / c.more)} before ${holder}'s weaker effect)` : '';
    out.push(`takes ${fmt(c.armour)} armour off the enemy${was}`);
  }
  const by = new Map<number, string[]>();
  for (const [t, v] of Object.entries(c.res)) by.set(v, [...(by.get(v) ?? []), t]);
  for (const [v, ts] of by)
    out.push(`${v < 0 ? 'lowers' : 'raises'} ${list(ts)} resistance by ${fmt(Math.abs(v))}%`);
  for (const s of c.notCounted) out.push(/fragility/i.test(s) ? 'adds Fragility' : plain(s));
  return out.join(', ') || 'no effect the app knows';
}
function curseRow(c: Curse, b: Basis, held: string): CurseRow {
  const e = b.enemy;
  const word = e ? enemyWord(e) : 'enemy';
  const works = !!e && curseApplies(e, c.cap);
  const status: Fx = !e
    ? { text: 'no enemy data', tone: 'none' }
    : works
      ? { text: `works on this ${word}`, tone: 'more' }
      : { text: `does not work: this ${word} is level ${e.level}`, tone: 'nc' };
  const extra = c.notCounted.map((s) => `${plain(s)} not worked out yet`).join(DOT);
  return {
    gem: c.name,
    sub: `level ${c.level}${held ? ` · in ${held}` : ''}`,
    what: curseWhat(c, held),
    cap: c.cap > 0 ? String(c.cap) : 'any',
    status,
    extra,
    off: !works,
  };
}
function notes(b: Basis, hs: Holder[]): string {
  const out: string[] = [];
  const strong = hs.find((h) => h.held.some((c) => c.more !== 1));
  if (strong)
    out.push(
      `${strong.g.name} level ${strong.g.level} makes its curses ${fmt(strong.held[0].more * 100)}% as strong.`,
    );
  if (b.enemy && b.enemy.curseEffect !== 1)
    out.push(`A ${enemyWord(b.enemy)} takes ${fmt(b.enemy.curseEffect * 100)}% of every curse's effect.`);
  return [...out, 'Both come from the gem and enemy data.'].join(' ');
}

export function otherView(b: Basis, picked = true): OtherView {
  const found = cursesFor(b.o, b.set).curses;
  const hs = holdersOf(b, found);
  const pu = providersAt(b, enemyPower(b));
  const rows = pu.flatMap((u) => rowsOf(u, b));
  for (const h of hs) {
    const own = `holds ${list(h.held.map((c) => c.name))}`;
    rows.push({
      gem: h.g.name,
      kind: 'Curse aura',
      sub: `level ${h.g.level}`,
      own,
      when: 'always on, as an aura',
      dmg: '\u2014',
      counted: { text: 'see the curses below', tone: 'none' },
      pob: false,
    });
  }
  const holder = (c: Curse): string => hs.find((h) => h.held.includes(c))?.g.name ?? '';
  const word = b.enemy ? `${b.enemy.label}, level ${b.enemy.level}` : 'no enemy';
  const stamp = b.set.gems ? `patch ${b.set.gems.dataPatch ?? 'unknown'}` : 'unknown';
  return {
    show: rows.length > 0 || found.length > 0,
    sub: `What your cries, heralds and curses do, against the enemy${picked ? ' picked above' : ''} (${word}). Own numbers: ${stamp}.`,
    rows,
    legend:
      'Herald and Combust damage is per event (a shatter, a corpse), never added to damage a second, because it depends on how often you kill.',
    curses: found.map((c) => curseRow(c, b, holder(c))),
    cursesNote: notes(b, hs),
  };
}

// The Build Planner row of a warcry, herald, curse or curse holder: one line, and the rows behind it. Null for any other skill.
export function kindStats(b: Basis, name: string, level: number): KindStats | null {
  const power = enemyPower(b);
  const word = b.enemy ? enemyWord(b.enemy) : 'enemy';
  const found = cursesFor(b.o, b.set).curses;
  const u = providersAt(b, power).find((x) => x.source === name);
  const c = found.find((x) => x.name === name);
  const h = holdersOf(b, found).find((x) => x.g.name === name);
  if (u) return providerStats(u, b, level, power, word);
  if (h) return holderStats(h, b);
  return c ? curseStats(c, b, holdersOf(b, found), word) : null;
}
function providerStats(u: ProviderUse, b: Basis, level: number, power: number, word: string): KindStats {
  const parts: string[] = [];
  const rows: KindStats['rows'] = [];
  if (u.gains.length) {
    const gains = u.gains.map((g) => `+${g.pct}% gained as ${g.type}`);
    const needs = u.gains[0].needs.join(' and ').toLowerCase();
    parts.push(
      u.empowers
        ? `Empowers ${u.empowers} ${needs} attacks per cry: ${gains.join(', ')}`
        : 'Empowers no attack against this enemy',
    );
    rows.push({
      label: 'Empowered attacks per cry',
      value: String(u.empowers),
      sub: `power ${power}, against a ${word}`,
    });
    rows.push({ label: 'One cry every', value: `${fmt(u.cycle, 2)} s`, sub: '' });
    for (const g of u.gains)
      rows.push({
        label: `Gained as ${g.type}`,
        value: `${g.pct}%`,
        sub: `on empowered ${g.needs.join(' and ').toLowerCase()} attacks`,
      });
  }
  if (u.own) {
    const rate = (u.own.min + u.own.max) / 2 / u.cycle;
    parts.push(
      `Own hit ${range(u.own)} ${u.own.types}, once every ${fmt(u.cycle, 2)} s: ${n1(rate)} a second`,
    );
    rows.push({
      label: 'Own hit',
      value: `${range(u.own)} ${u.own.types}`,
      sub: `once every ${fmt(u.cycle, 2)} s: ${n1(rate)} a second`,
    });
  }
  for (const e of u.events) {
    const label = e.label.startsWith(`${u.source} `) ? cap(e.label.slice(u.source.length + 1)) : e.label;
    const pob = e.pobCounts ? '' : '; Path of Building does not count this';
    parts.push(`${label} ${range(e)} ${e.types} ${WHEN[e.per] ?? `per ${e.per}`}`);
    rows.push({
      label,
      value: `${range(e)} ${e.types}`,
      sub: `${WHEN[e.per] ?? `per ${e.per}`}${e.note ? `; ${e.note}` : ''}${pob}`,
    });
  }
  if (u.later.length) parts.push('Not worked out yet');
  const basis = `From the gem data at level ${level}, against the ${word}. Change the enemy on the Offence tab.${u.events.length ? ' Event damage is never added to damage a second: it depends on how often you kill.' : ''}`;
  return { summary: parts.join(DOT) || 'Not worked out yet', rows, basis };
}
function holderStats(h: Holder, b: Basis): KindStats {
  const caps = h.held.map((c) => c.cap).filter((x) => x > 0);
  const stop = caps.length ? `: they stop working above enemy level ${list(caps.map(String))}` : '';
  const rows = h.held.map((c) => ({
    label: c.name,
    value: curseWhat(c, h.g.name),
    sub: c.cap > 0 ? `works up to enemy level ${c.cap}` : 'works on any enemy',
  }));
  return {
    summary: `Curse aura holding ${list(h.held.map((c) => c.name))}${stop}`,
    rows,
    basis: `From the gem data, against the ${b.enemy ? enemyWord(b.enemy) : 'enemy'}.`,
  };
}
function curseStats(c: Curse, b: Basis, hs: Holder[], word: string): KindStats {
  const held = hs.find((h) => h.held.includes(c))?.g.name ?? '';
  const where = held ? `, in ${held} (${fmt(c.more * 100)}% effect)` : '';
  const end = c.cap > 0 ? `does not work above enemy level ${c.cap}` : 'works on any enemy';
  const row = curseRow(c, b, held);
  return {
    summary: `${cap(curseWhat(c, held).replace(/ \(.*?\)/, ''))}${where}: ${end}`,
    rows: [{ label: 'Against this ' + word, value: row.status.text, sub: row.extra }],
    basis: 'From the gem data and the enemy rules. Change the enemy on the Offence tab.',
  };
}

// The warcries that empower an attack with these types, and the average percent they add to its damage.
export function criesOn(b: Basis, types: string[], rate: number): { pct: number; names: string[] } {
  const pu = providersAt(b, enemyPower(b));
  const gain = gainOn(
    pu.flatMap((u) => u.gains),
    types,
    rate,
  );
  const fits = (u: ProviderUse): boolean => {
    return u.empowers > 0 && u.gains.some((g) => g.needs.every((n) => types.includes(n)));
  };
  return {
    pct: Object.values(gain).reduce((t, v) => t + (v ?? 0), 0),
    names: pu.filter(fits).map((u) => u.source),
  };
}
