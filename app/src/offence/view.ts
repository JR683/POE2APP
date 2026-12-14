// O3: what the Offence tab will show, as plain data (O4 draws it): Path of Building's own main-skill numbers and our weapon number,
// kept apart. A number that cannot be worked out is "not worked out", never 0.
import type { MechanicsPack } from '../defence/types';
import { CONF_LABEL } from '../defenceUi';
import type { GameIndex, ItemBase } from '../gameDataLib';
import { weaponBaseOf } from './bases';
import type { Offence, OffenceWeapon } from './skills';
import { WEAPON_DMG, weaponStats } from './weapon';
import type { WeaponDmg } from './weapon';

export interface Tile { label: string; value: string; sub: string }
export interface Check { text: string; ok: boolean }
export interface MainView { name: string; level: number; supports: string[]; status: 'worked' | 'not-worked-out' | 'no-data'; chip: string; tiles: Tile[]; reason: string | null; checks: Check[] }
export type WeaponKind = 'ok' | 'none' | 'no-data' | 'no-game-data' | 'old-game-data' | 'unknown-base' | 'ambiguous-base' | 'not-attack' | 'no-rules';
export interface WeaponView {
  kind: WeaponKind; reason: string | null; title: string; sub: string; chip: string | null;
  rows: { label: string; value: string }[]; tiles: Tile[]; note: string; maths: string[]; bonded: string[]; notCounted: string[]; used: number; other: number;
}
export interface SkillRow { name: string; level: number; supports: string[]; main: boolean; enabled: boolean }
export interface OffenceView { main: MainView; weapon: WeaponView; skills: SkillRow[]; notWorkedOut: string[] }

export const NOT_WORKED_OUT_LIST = [
  "Herald of Ash burn and Repulsion's Fragility",
  'Cries, heralds and curses on spells (they are worked out for weapon attacks)',
  'Critical hits on the Support gems card, which shows the gems alone (supports, passive tree and gear for weapon attacks and spells are worked out in the top card and Where the damage comes from); buffs and charges',
  'Minions are not covered yet',
  "Damage over time worked out by the app (Path of Building's number is shown)",
];

// Display numbers, halves rounded up (497.55 shows as 497.6). toPrecision first, so float noise such as 497.54999999999995 cannot change the half.
export function fmt(n: number, digits = 0): string {
  const f = 10 ** digits;
  const [i, d] = (Math.floor(Number(Math.abs(n).toPrecision(12)) * f + 0.5) / f).toFixed(digits).split('.');
  return (n < 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? `.${d}` : '');
}
const big = (n: number): string => fmt(n, n >= 100 ? 0 : 1);
const tidy = (n: number): string => String(Number(n.toPrecision(10)));
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);

function mainView(o: Offence | undefined): MainView {
  const g = o?.groups[o.main - 1];
  const name = g?.name || 'the main skill';
  const base = { name, level: g?.level ?? 0, supports: g?.supports ?? [], chip: 'From Path of Building', tiles: [] as Tile[], checks: [] as Check[] };
  if (!o) return { ...base, status: 'no-data', reason: 'This build was imported before skills and weapons were kept. Import it again to see them.' };
  const s = o.stats;
  const v = (k: string): number => s[k] ?? 0;
  const dps = ['TotalDPS', 'CombinedDPS', 'FullDPS'].some((k) => v(k) > 0);
  if (!dps) {
    const parts = [`Path of Building did not work out DPS for ${name}. It exported 0 per second${'Speed' in s && v('Speed') === 0 ? ' and a use speed of 0, which happens for skills that are triggered, are buffs or are used by something else' : ''}.`];
    if (v('AverageHit') > 0) parts.push(`Its average hit is ${fmt(v('AverageHit'))}.`);
    if (v('Cooldown') > 0) parts.push(`Its cooldown is ${tidy(Number(fmt(v('Cooldown'), 1)))} seconds.`);
    parts.push('To see DPS here, pick a damaging skill as the main skill in Path of Building (Skills tab), then export again.');
    return { ...base, status: 'not-worked-out', reason: parts.join(' ') };
  }
  const tiles: Tile[] = [];
  const hit = v('TotalDPS');
  const over = v('TotalDotDPS');
  const kinds = [['IgniteDPS', 'Ignite'], ['BleedDPS', 'Bleed'], ['PoisonDPS', 'Poison']].filter(([k]) => v(k) > 0).map(([, n]) => n);
  if (v('CombinedDPS') > 0) tiles.push({ label: 'Combined DPS', value: big(v('CombinedDPS')), sub: 'hits and damage over time' });
  if (hit > 0) tiles.push({ label: 'Hit DPS', value: big(hit), sub: v('AverageDamage') > 0 && v('Speed') > 0 ? `${fmt(v('AverageDamage'))} × ${fmt(v('Speed'), 2)} a second` : 'per second' });
  if (over > 0) tiles.push({ label: 'Over time', value: big(over), sub: kinds.join(', ') || 'damage over time' });
  if (v('CritChance') > 0) tiles.push({ label: 'Critical hit', value: `${fmt(v('CritChance'), 1)}%`, sub: `× ${fmt(v('CritMultiplier'), 2)} damage` });
  const checks: Check[] = [];
  const near = (a: number, b: number): boolean => Math.abs(a - b) <= Math.max(0.05, Math.abs(b) * 0.001);
  if (v('AverageDamage') > 0 && v('Speed') > 0 && hit > 0) {
    const calc = v('AverageDamage') * v('Speed');
    checks.push({ ok: near(calc, hit), text: `Average damage × speed: ${fmt(v('AverageDamage'), 1)} × ${fmt(v('Speed'), 2)} = ${fmt(calc, 1)}; Path of Building says ${fmt(hit, 1)} for the hits` });
  }
  if (v('CombinedDPS') > 0 && hit > 0) {
    const calc = hit + over;
    checks.push({ ok: near(calc, v('CombinedDPS')), text: `Hits + over time: ${fmt(hit, 1)} + ${fmt(over, 1)} = ${fmt(calc, 1)}; Path of Building says ${fmt(v('CombinedDPS'), 1)} combined` });
  }
  return { ...base, status: 'worked', reason: null, tiles, checks };
}

const wNone = (kind: WeaponKind, reason: string, w?: OffenceWeapon): WeaponView =>
  ({ kind, reason, title: w ? `Weapon: ${w.name}` : 'Weapon', sub: w ? `${w.base}, quality ${w.quality}%` : '', chip: null, rows: [], tiles: [], note: '', maths: [], bonded: [], notCounted: [], used: 0, other: 0 });

function weaponView(o: Offence | undefined, bases: ItemBase[], index: GameIndex | null, pack: MechanicsPack | null, patch?: string): WeaponView {
  if (!o) return wNone('no-data', 'This build was imported before skills and weapons were kept. Import it again to see them.');
  const w = o.weapon;
  if (!w) return wNone('none', 'There is no weapon in the weapon set that the main skill uses.');
  if (bases.length === 0 || !index || index.dataPatch === null) return wNone('no-game-data', 'Game data (item bases) has not been imported yet.', w);
  if (!index.counts.weapons) return wNone('old-game-data', 'The saved game data has no weapon numbers yet. It refreshes by itself every hour; to refresh it now run node scripts\\fetch-game-data.mjs in the app folder.', w);
  const named = bases.filter((b) => b.name === w.base);
  const hit = weaponBaseOf(bases, w.base);
  if (!hit) {
    if (named.length === 0) return wNone('unknown-base', `The game data has no base called ${w.base}.`, w);
    if (named.some((b) => b.weapon)) return wNone('ambiguous-base', `Two bases are called ${w.base} and their numbers differ, so the app cannot tell which one you have.`, w);
    return wNone('not-attack', `${w.base} has no attack damage of its own, so there is no weapon DPS.`, w);
  }
  const s = pack ? weaponStats(w, hit, pack, patch) : null;
  if (!s) return wNone('no-rules', 'The rule pack with the weapon rules could not be loaded.', w);
  const rows = WEAPON_DMG.filter((t) => s.damage[t]).map((t) => ({ label: `${cap(t)} damage`, value: `${fmt(s.damage[t]!.min)}–${fmt(s.damage[t]!.max)}` }));
  rows.push({ label: 'Attacks per second', value: fmt(s.attackRate, 2) }, { label: 'Critical hit chance', value: `${fmt(s.critChance, 2)}%` });
  const m = s.sums;
  const maths = [
    ...(hit.split ? [`Hidden base damage (game data): ${Object.entries(hit.split).map(([t, p]) => `${p}% ${t}`).join(', ')} of the ${hit.physMin}-${hit.physMax} base, rounded down; quality and increased physical damage leave that part alone`] : []),
    `Physical: ${hit.physMin}–${hit.physMax} base, + ${m.addMin.physical}–${m.addMax.physical} added, × (1 + ${tidy(m.physInc)}%), × (1 + ${tidy(m.quality)}% quality) = ${s.damage.physical ? `${fmt(s.damage.physical.min)}–${fmt(s.damage.physical.max)}` : '0'}`,
    ...WEAPON_DMG.filter((t: WeaponDmg) => t !== 'physical' && s.damage[t]).map((t) => `${cap(t)}: ${s.damage[t]!.min}–${s.damage[t]!.max} added`),
    `Attacks a second: 1000 / ${hit.attackTimeMs} ms = ${fmt(1000 / hit.attackTimeMs, 2)}, × (1 + ${tidy(m.speedInc)}%) = ${fmt(s.attackRate, 2)}`,
    `Critical hit chance: (${tidy(hit.critPct)}% + ${tidy(m.critFlat)}%) × (1 + ${tidy(m.critInc)}%) = ${fmt(s.critChance, 2)}%`,
    ...WEAPON_DMG.filter((t) => s.damage[t]).map((t) => `${cap(t)} DPS: (${s.damage[t]!.min} + ${s.damage[t]!.max}) / 2 × ${fmt(s.attackRate, 2)} = ${fmt(s.damage[t]!.dps, 1)}`),
  ];
  const other = Math.max(0, w.lines.length - s.used.length);
  return {
    kind: 'ok', reason: null, title: `Weapon: ${w.name}`, sub: `${w.base} (weapon set ${o.weaponSet}, the set ${o.pobMain === undefined ? setWhy(o) : `${o.groups[o.main - 1]?.name ?? 'the picked skill'} uses`}), quality ${w.quality}%`, chip: CONF_LABEL[s.confidence], rows,
    tiles: [{ label: 'Physical DPS', value: fmt(s.physicalDps, 1), sub: '' }, { label: 'Elemental DPS', value: fmt(s.elementalDps, 1), sub: '' }, { label: 'Total DPS', value: fmt(s.totalDps, 1), sub: '' }],
    note: `The number on the item, before the skill, supports, passive tree and enemy. Read from this weapon only: ${s.used.length} lines used, ${other} not about the weapon's own damage.`,
    maths, bonded: s.notCounted.filter((l) => /^Bonded:/i.test(l)), notCounted: s.notCounted.filter((l) => !/^Bonded:/i.test(l)), used: s.used.length, other,
  };
}

// HIT1: why the weapon card shows this weapon set, from the main skill's own switches (the rule the import uses).
function setWhy(o: Offence): string {
  const g = o.groups[o.main - 1];
  if (!g || !g.name || (!g.set1 && !g.set2)) return 'Path of Building has active';
  if (g.set1 && g.set2) return `Path of Building has active; ${g.name} is switched on in both sets`;
  return `${g.name} is only switched on in`;
}
export function buildOffenceView(c: { offence?: Offence } | null, bases: ItemBase[], index: GameIndex | null, pack: MechanicsPack | null, patch?: string): OffenceView {
  const o = c?.offence;
  return {
    main: mainView(o), weapon: weaponView(o, bases, index, pack, patch), notWorkedOut: NOT_WORKED_OUT_LIST,
    skills: (o?.groups ?? []).flatMap((g, i) => [
      { name: g.name, level: g.level, supports: g.supports, main: i === o!.main - 1, enabled: g.enabled },
      ...(g.extras ?? []).map((e) => ({ name: e.name, level: e.level, supports: g.supports, main: false, enabled: g.enabled })),
    ]).filter((r) => r.name),
  };
}
