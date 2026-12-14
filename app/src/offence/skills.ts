// O1a: what the character import keeps for the coming DPS engine: the skill groups, the main skill's weapon lines and the
// offence numbers Path of Building worked out for its main skill. Text and numbers only, never the code. Nothing is shown yet.
import { activeWeaponSet } from '../defence/mods';
import type { OffenceEnemy } from './enemy';

export interface ExtraGem { name: string; level: number; gemId: string | null } // IMPORTFIX1: an active gem after the first one in a socket group, like the curse in Blasphemy
export interface OffenceSkill {
  name: string; level: number; supports: string[]; enabled: boolean; set1: boolean; set2: boolean; slot: string | null; source: string | null;
  gemId?: string | null; supportIds?: string[]; sourceRarity?: string | null; // P09a: gem item ids (for the .build file); supportIds line up with supports
  supportLevels?: number[]; // O6c: support gem levels, lined up with supports; empty when imported before O6c (read as level 1)
  extras?: ExtraGem[]; // IMPORTFIX1: the other switched on active gems of the group; missing when there are none or when imported before 0.21.49
}
export interface OffenceWeapon { slot: string; name: string; base: string; rarity: string; quality: number; lines: string[] }
export interface Offence {
  pobMain?: number; // MS1: set only on the copy the Show skill picker makes: Path of Building's own main skill (1-based)
  main: number; weaponSet: 1 | 2; groups: OffenceSkill[]; weapon: OffenceWeapon | null; stats: Record<string, number>;
  offhand: OffenceWeapon | null; // O1b: the off hand item (a shield or a second weapon), so dual wield can be worked out
  critWeak?: number; // CRITW10: flat critical hit chance (percent) from Critical Weakness, set by the Offence tab, never saved
  enemy?: OffenceEnemy; // DX2: PoB's enemy options (boss kind, level, warcry power, resistances), when the build has them
}

// PoB2 PlayerStat names for the main skill (they are 0 when Path of Building did not work the main skill out).
export const OFFENCE_STATS = [
  'TotalDPS', 'CombinedDPS', 'FullDPS', 'AverageHit', 'AverageDamage', 'Speed', 'PreEffectiveCritChance', 'CritChance', 'CritMultiplier', 'HitChance',
  'TotalDot', 'TotalDotDPS', 'IgniteDPS', 'BleedDPS', 'PoisonDPS', 'Cooldown',
  'Dex', // H4: Dexterity, for Accuracy (saved from 0.23.8 on)
];
const MAX_GROUPS = 40;
const MAX_SUPPORTS = 12;
const MAX_LINES = 40;
const MAX_EXTRAS = 8;

const unescapeXml = (s: string): string => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
const attr = (s: string, name: string): string | undefined => {
  const v = new RegExp(`\\b${name}="([^"]*)"`).exec(s)?.[1];
  return v === undefined ? undefined : unescapeXml(v);
};
const isSupport = (gem: string) => /Support/.test(attr(gem, 'skillId') ?? '') || /\/SupportGem/.test(attr(gem, 'gemId') ?? '');

// P10a: the rarity (UNIQUE, RARE...) of the item named in a skill's source, "Item:14:Name, Base". Null for gems and the default attack.
function rarityOf(xml: string, source: string): string | null {
  const id = /^Item:(\d+):/.exec(source)?.[1];
  const body = id ? new RegExp(`<Item\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)<\/Item>`).exec(xml)?.[1] : undefined;
  return (body ? /Rarity:\s*([A-Za-z]+)/.exec(body)?.[1] ?? '' : '').toUpperCase().slice(0, 12) || null;
}

function findGroups(xml: string): OffenceSkill[] {
  const skills = /<Skills\b([^>]*)>([\s\S]*?)<\/Skills>/.exec(xml);
  let text = skills ? skills[2] : '';
  const sets = [...text.matchAll(/<SkillSet\b([^>]*)>([\s\S]*?)<\/SkillSet>/g)];
  const set = sets.find((m) => attr(m[1], 'id') === attr(skills?.[1] ?? '', 'activeSkillSet')) ?? sets[0];
  if (set) text = set[2];
  const out: OffenceSkill[] = [];
  for (const g of text.matchAll(/<Skill\b([^>]*)>([\s\S]*?)<\/Skill>/g)) {
    const gems = [...g[2].matchAll(/<Gem\b([^>]*)>/g)].map((m) => m[1]);
    const actives = gems.filter((x) => !isSupport(x) && attr(x, 'nameSpec'));
    const active = actives[0];
    const extras = actives.slice(1).filter((x) => attr(x, 'enabled') !== 'false').slice(0, MAX_EXTRAS)
      .map((x) => ({ name: (attr(x, 'nameSpec') ?? '').slice(0, 60), level: Number(attr(x, 'level')) || 0, gemId: (attr(x, 'gemId') ?? '').slice(0, 120) || null }));
    const sup = gems.filter((x) => isSupport(x) && attr(x, 'enabled') !== 'false').map((x) => ({ n: (attr(x, 'nameSpec') ?? '').slice(0, 60), id: (attr(x, 'gemId') ?? '').slice(0, 120), lv: Number(attr(x, 'level')) || 1 })).filter((s) => s.n).slice(0, MAX_SUPPORTS);
    out.push({
      name: (active ? attr(active, 'nameSpec') : '')!.slice(0, 60), level: Number(active ? attr(active, 'level') : 0) || 0,
      supports: sup.map((s) => s.n), supportIds: sup.map((s) => s.id), supportLevels: sup.map((s) => s.lv), gemId: active ? (attr(active, 'gemId') ?? '').slice(0, 120) || null : null,
      enabled: attr(g[1], 'enabled') !== 'false', set1: attr(g[1], 'set1') !== 'false', set2: attr(g[1], 'set2') !== 'false',
      slot: (attr(g[1], 'slot') ?? '').slice(0, 40) || null, source: (attr(g[1], 'source') ?? '').slice(0, 80) || null, sourceRarity: rarityOf(xml, attr(g[1], 'source') ?? ''),
      ...(extras.length ? { extras } : {}),
    });
    if (out.length >= MAX_GROUPS) break;
  }
  return out;
}

// The main hand weapon of the weapon set that the main skill uses (the same rule as the defence mods), lines as text.
function findWeapon(xml: string, hand: 1 | 2 = 1): { weaponSet: 1 | 2; weapon: OffenceWeapon | null } {
  const items = /<Items\b([^>]*)>([\s\S]*?)<\/Items>/.exec(xml);
  const sets = items ? [...items[2].matchAll(/<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/g)] : [];
  const set = items ? sets.find((m) => attr(m[1], 'id') === attr(items[1], 'activeItemSet')) ?? sets[0] : undefined;
  const weaponSet = activeWeaponSet(xml, !!set && attr(set[1], 'useSecondWeaponSet') === 'true');
  if (!items || !set) return { weaponSet, weapon: null };
  const slot = 'Weapon ' + hand + (weaponSet === 2 ? ' Swap' : '');
  const id = [...set[2].matchAll(/<Slot\b([^>]*?)\/?>/g)].find((m) => attr(m[1], 'name') === slot)?.[1];
  const itemId = id ? attr(id, 'itemId') : undefined;
  const item = itemId && itemId !== '0' ? [...items[2].matchAll(/<Item\b([^>]*)>([\s\S]*?)<\/Item>/g)].find((m) => attr(m[1], 'id') === itemId) : undefined;
  if (!item) return { weaponSet, weapon: null };
  const rows = unescapeXml(item[2].replace(/<[^>]*>/g, '')).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const variant = rows.find((l) => l.startsWith('Selected Variant:'))?.split(':')[1]?.trim();
  const rarity = (rows[0] ?? '').replace(/^Rarity:\s*/, '').toUpperCase();
  const named = rarity === 'UNIQUE' || rarity === 'RARE';
  const from = rows.findIndex((l) => l.startsWith('Implicits:')) + 1;
  const lines: string[] = [];
  for (const row of from > 0 ? rows.slice(from) : []) {
    const tags = row.match(/^(\{[^}]*\})*/)?.[0] ?? '';
    const v = /\{variant:([\d,]+)\}/.exec(tags);
    if (v && !(variant && v[1].split(',').includes(variant))) continue;
    const line = row.slice(tags.length).trim();
    if (line && line !== 'Corrupted' && lines.length < MAX_LINES) lines.push(line.slice(0, 140));
  }
  const quality = Number(rows.find((l) => l.startsWith('Quality:'))?.split(':')[1]) || 0;
  return { weaponSet, weapon: { slot, name: (rows[1] ?? '').slice(0, 60), base: (rows[named ? 2 : 1] ?? '').slice(0, 60), rarity: rarity.slice(0, 12), quality, lines } };
}

// DX2: the enemy options of the active Configuration set.
const ENEMY_INPUTS: Record<string, string> = { enemyLevel: 'level', multiplierWarcryPower: 'power', enemyFireResist: 'fire', enemyColdResist: 'cold', enemyLightningResist: 'lightning', enemyChaosResist: 'chaos' };
function findEnemy(xml: string): OffenceEnemy | undefined {
  const cfg = /<Config\b([^>]*)>([\s\S]*?)<\/Config>/.exec(xml);
  if (!cfg) return undefined;
  const sets = [...cfg[2].matchAll(/<ConfigSet\b([^>]*)>([\s\S]*?)<\/ConfigSet>/g)];
  const set = sets.find((m) => attr(m[1], 'id') === attr(cfg[1], 'activeConfigSet')) ?? sets[0];
  const raw: Record<string, unknown> = { res: {} };
  for (const m of (set ? set[2] : cfg[2]).matchAll(/<Input\b([^>]*?)\/?>/g)) {
    const name = attr(m[1], 'name') ?? '';
    const n = attr(m[1], 'number');
    if (name === 'enemyIsBoss') raw.boss = attr(m[1], 'string');
    else if (name in ENEMY_INPUTS && n !== undefined) (['level', 'power'].includes(ENEMY_INPUTS[name]) ? raw : (raw.res as Record<string, unknown>))[ENEMY_INPUTS[name]] = Number(n);
  }
  return cleanEnemy(raw).enemy;
}
// A saved enemy block, cleaned. Nothing usable gives no field.
function cleanEnemy(raw: unknown): { enemy?: OffenceEnemy } {
  const e = raw as OffenceEnemy | null;
  if (!e || typeof e !== 'object') return {};
  const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1000 ? v : undefined);
  const res: NonNullable<OffenceEnemy['res']> = {};
  for (const k of ['fire', 'cold', 'lightning', 'chaos'] as const) if (num(e.res?.[k]) !== undefined) res[k] = num(e.res?.[k]);
  const out: OffenceEnemy = { ...(typeof e.boss === 'string' && e.boss ? { boss: e.boss.slice(0, 20) } : {}), ...(num(e.level) ? { level: num(e.level) } : {}), ...(num(e.power) !== undefined ? { power: num(e.power) } : {}), ...(Object.keys(res).length ? { res } : {}) };
  return Object.keys(out).length ? { enemy: out } : {};
}

export function findOffence(xml: string): Offence {
  const build = /<Build\b([^>]*)>/.exec(xml);
  const stats: Record<string, number> = {};
  for (const m of xml.matchAll(/<PlayerStat\b([^>]*)>/g)) {
    const stat = attr(m[1], 'stat') ?? '';
    const v = Number(attr(m[1], 'value'));
    if (OFFENCE_STATS.includes(stat) && Number.isFinite(v) && !(stat in stats)) stats[stat] = v;
  }
  const off = findWeapon(xml, 2).weapon;
  const enemy = findEnemy(xml);
  return { main: Number(build ? attr(build[1], 'mainSocketGroup') : 1) || 1, ...findWeapon(xml), offhand: off && { ...off, lines: off.lines.slice(0, 20) }, groups: findGroups(xml), stats, ...(enemy ? { enemy } : {}) };
}

// A saved character's offence data, cleaned: known fields only, short text, finite numbers. Missing means saved before 0.21.0.
export function cleanOffence(raw: unknown): Offence | undefined {
  const o = cleanBase(raw);
  if (!o) return undefined;
  return { ...o, offhand: cleanBase({ groups: [], weapon: (raw as Partial<Offence>).offhand })?.weapon ?? null, ...cleanEnemy((raw as Partial<Offence>).enemy) };
}

// IMPORTFIX1: the extra gems of a saved group, cleaned. Nothing or nothing usable gives no field, so older saved builds load as they were.
function cleanExtras(raw: unknown): { extras?: ExtraGem[] } {
  if (!Array.isArray(raw)) return {};
  const list: ExtraGem[] = [];
  for (const e of raw.slice(0, MAX_EXTRAS)) {
    const x = e as Partial<ExtraGem> | null;
    if (!x || typeof x !== 'object' || typeof x.name !== 'string' || !x.name) continue;
    list.push({ name: x.name.slice(0, 60), level: Number.isFinite(x.level) ? Number(x.level) : 0, gemId: typeof x.gemId === 'string' && x.gemId ? x.gemId.slice(0, 120) : null });
  }
  return list.length ? { extras: list } : {};
}

function cleanBase(raw: unknown): Omit<Offence, 'offhand'> | undefined {
  const o = raw as Partial<Offence> | null;
  if (!o || typeof o !== 'object' || !Array.isArray(o.groups)) return undefined;
  const text = (v: unknown, n: number): string => (typeof v === 'string' ? v.slice(0, n) : '');
  const opt = (v: unknown, n: number): string | null => text(v, n) || null;
  const stats: Record<string, number> = {};
  for (const k of OFFENCE_STATS) if (Number.isFinite(o.stats?.[k])) stats[k] = Number(o.stats?.[k]);
  const w = o.weapon;
  return {
    main: Number.isInteger(o.main) && Number(o.main) > 0 ? Number(o.main) : 1, weaponSet: o.weaponSet === 2 ? 2 : 1,
    groups: o.groups.slice(0, MAX_GROUPS).filter((g): g is OffenceSkill => !!g && typeof g === 'object').map((g) => ({
      name: text(g.name, 60), level: Number.isFinite(g.level) ? Number(g.level) : 0,
      supports: Array.isArray(g.supports) ? g.supports.filter((s) => typeof s === 'string').slice(0, MAX_SUPPORTS).map((s) => text(s, 60)) : [],
      supportIds: Array.isArray(g.supportIds) ? g.supportIds.filter((s) => typeof s === 'string').slice(0, MAX_SUPPORTS).map((s) => text(s, 120)) : [], gemId: opt(g.gemId, 120), sourceRarity: opt(g.sourceRarity, 12),
      supportLevels: Array.isArray(g.supportLevels) ? g.supportLevels.slice(0, MAX_SUPPORTS).map((n) => (Number.isFinite(n) && Number(n) > 0 ? Number(n) : 1)) : [],
      enabled: g.enabled !== false, set1: g.set1 !== false, set2: g.set2 !== false, slot: opt(g.slot, 40), source: opt(g.source, 80),
      ...cleanExtras(g.extras),
    })),
    weapon: w && typeof w === 'object' && Array.isArray(w.lines)
      ? { slot: text(w.slot, 20), name: text(w.name, 60), base: text(w.base, 60), rarity: text(w.rarity, 12), quality: Number.isFinite(w.quality) ? Number(w.quality) : 0, lines: w.lines.filter((l) => typeof l === 'string').slice(0, MAX_LINES).map((l) => text(l, 140)) }
      : null,
    stats,
  };
}
