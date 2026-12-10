// Reads item text pasted by the user (copied in game with Ctrl+C, or Ctrl+Alt+C for tiers). Nothing is fetched or read from the game.
import type { ItemBase } from './gameDataLib';

export type ItemRarity = 'normal' | 'magic' | 'rare' | 'unique' | 'currency' | 'gem' | 'unknown';
export type ModKind = 'implicit' | 'explicit' | 'enchant' | 'rune' | 'crafted' | 'fractured' | 'desecrated';

export interface ModValue {
  value: number;
  min: number | null;
  max: number | null;
}

export interface ItemMod {
  kind: ModKind;
  slot: 'prefix' | 'suffix' | null;
  name: string | null;
  tier: number | null;
  tags: string[];
  text: string;
  values: ModValue[];
  roll: number | null;
}

export interface ItemProperty {
  name: string;
  value: string;
  augmented: boolean;
}

export interface ParsedItem {
  itemClass: string;
  rarity: ItemRarity;
  name: string;
  baseType: string | null;
  base: ItemBase | null;
  itemLevel: number | null;
  quality: number | null;
  requires: { level: number; str: number; dex: number; int: number };
  sockets: number | null;
  properties: ItemProperty[];
  mods: ItemMod[];
  grantedSkills: string[];
  flavour: string[];
  corrupted: boolean;
  unidentified: boolean;
  mirrored: boolean;
  fractured: boolean;
  advanced: boolean; // true when the text has the Ctrl+Alt+C modifier headers (tiers)
  affixes: { prefix: number; suffix: number } | null;
}

const MAX_TEXT = 20_000;
// P11: the game adds this to lines it cannot scale; the line itself still counts.
const UNSCALABLE = /\s+(?:\u2014|-{1,2})\s+Unscalable Value$/i;
const NUM = String.raw`-?\d[\d,]*(?:\.\d+)?`;
const toNum = (s: string): number => Number(s.replace(/,/g, ''));
const RARITIES: Record<string, ItemRarity> = { normal: 'normal', magic: 'magic', rare: 'rare', unique: 'unique', currency: 'currency', gem: 'gem' };
const SUFFIX_KINDS: Record<string, ModKind> = {
  implicit: 'implicit', enchant: 'enchant', rune: 'rune', 'added rune': 'rune', crafted: 'crafted', fractured: 'fractured', desecrated: 'desecrated',
};

interface Header {
  kind: ModKind;
  slot: 'prefix' | 'suffix' | null;
  name: string | null;
  tier: number | null;
  tags: string[];
}

function parseHeader(line: string): Header {
  const [left, tagText] = line.slice(1, -1).split('\u2014').map((s) => s.trim());
  const tier = /\(Tier:\s*(\d+)\)/.exec(left);
  const name = /"([^"]+)"/.exec(left);
  const kind: ModKind = /Implicit Modifier/i.test(left) ? 'implicit' : /Fractured/i.test(left) ? 'fractured' : /Desecrated/i.test(left) ? 'desecrated' : /Crafted/i.test(left) ? 'crafted' : 'explicit';
  return {
    kind,
    slot: /Prefix Modifier/i.test(left) ? 'prefix' : /Suffix Modifier/i.test(left) ? 'suffix' : null,
    name: name ? name[1] : null,
    tier: tier ? Number(tier[1]) : null,
    tags: tagText ? tagText.split(',').map((t) => t.trim()).filter(Boolean) : [],
  };
}

function readValues(line: string): { text: string; values: ModValue[] } {
  const values: ModValue[] = [];
  const re = new RegExp(`(${NUM})(?:\\((${NUM})-(${NUM})\\))?`, 'g');
  for (const m of line.matchAll(re)) values.push({ value: toNum(m[1]), min: m[2] === undefined ? null : toNum(m[2]), max: m[3] === undefined ? null : toNum(m[3]) });
  return { text: line.replace(new RegExp(`\\((${NUM})-(${NUM})\\)`, 'g'), ''), values };
}

function rollOf(values: ModValue[]): number | null {
  const parts = values.filter((v) => v.min !== null && v.max !== null && v.max > v.min).map((v) => Math.min(1, Math.max(0, (v.value - (v.min as number)) / ((v.max as number) - (v.min as number)))));
  return parts.length ? Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100) / 100 : null;
}

function parseMods(lines: string[], into: ItemMod[]): boolean {
  let header: Header | null = null;
  let current: ItemMod | null = null;
  let sawHeader = false;
  for (const full of lines) {
    const raw = full.replace(UNSCALABLE, '');
    if (raw.startsWith('{') && raw.endsWith('}')) {
      header = parseHeader(raw);
      current = null;
      sawHeader = true;
      continue;
    }
    if (raw.startsWith('(')) continue;
    const tag = /\s\((implicit|enchant|rune|added rune|desecrated|crafted|fractured)\)$/i.exec(raw);
    const { text, values } = readValues(tag ? raw.slice(0, tag.index) : raw);
    const kind = tag ? SUFFIX_KINDS[tag[1].toLowerCase()] : header ? header.kind : 'explicit';
    if (header && current) {
      current.text += ` / ${text}`;
      current.values.push(...values);
      current.roll = rollOf(current.values);
      continue;
    }
    current = { kind, slot: header ? header.slot : null, name: header ? header.name : null, tier: header ? header.tier : null, tags: header ? header.tags : [], text, values, roll: rollOf(values) };
    into.push(current);
    if (!header) current = null;
  }
  return sawHeader;
}

function readRequires(text: string): ParsedItem['requires'] {
  const r = { level: 0, str: 0, dex: 0, int: 0 };
  const level = /Level:?\s*(\d+)/.exec(text);
  if (level) r.level = Number(level[1]);
  for (const m of text.matchAll(/(\d+)\s*(?:\(unmet\)\s*)?(Str|Dex|Int)[a-z]*/g)) r[m[2].toLowerCase() as 'str' | 'dex' | 'int'] = Number(m[1]);
  for (const m of text.matchAll(/(Str|Dex|Int)[a-z]*:\s*(\d+)/g)) r[m[1].toLowerCase() as 'str' | 'dex' | 'int'] = Number(m[2]);
  return r;
}

function matchBase(name: string, exact: boolean, bases: ItemBase[]): ItemBase | null {
  const n = name.toLowerCase();
  if (exact) return bases.find((b) => b.name.toLowerCase() === n) ?? null;
  let best: ItemBase | null = null;
  for (const b of bases) if (` ${n} `.includes(` ${b.name.toLowerCase()} `) && (!best || b.name.length > best.name.length)) best = b;
  return best;
}

export function parseItem(input: string, bases: ItemBase[] = []): ParsedItem {
  const text = input.replace(/^\uFEFF/, '').replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n').trim();
  if (!text) throw new Error('Paste an item first.');
  if (text.length > MAX_TEXT) throw new Error('That text is too long to be one item.');
  const sections = text.split(/\n-{4,}[ \t]*\n/).map((s) => s.split('\n').map((l) => l.trim()).filter(Boolean)).filter((s) => s.length > 0);
  const head = sections.shift() ?? [];
  const rarityLine = head.find((l) => /^Rarity:/i.test(l));
  if (!rarityLine) throw new Error('That does not look like item text. In the game, point at an item, press Ctrl+C (or Ctrl+Alt+C for tiers) and paste here.');
  const rarity = RARITIES[rarityLine.replace(/^Rarity:\s*/i, '').toLowerCase()] ?? 'unknown';
  const itemClass = (head.find((l) => /^Item Class:/i.test(l)) ?? '').replace(/^Item Class:\s*/i, '');
  const names = head.slice(head.indexOf(rarityLine) + 1);
  const item: ParsedItem = {
    itemClass, rarity, name: names[0] ?? '', baseType: null, base: null, itemLevel: null, quality: null, requires: { level: 0, str: 0, dex: 0, int: 0 },
    sockets: null, properties: [], mods: [], grantedSkills: [], flavour: [], corrupted: false, unidentified: false, mirrored: false, fractured: false, advanced: false, affixes: null,
  };
  const flagOf = (l: string): boolean => {
    const f = l.toLowerCase();
    if (f === 'corrupted') item.corrupted = true;
    else if (f === 'unidentified') item.unidentified = true;
    else if (f === 'mirrored') item.mirrored = true;
    else if (f === 'fractured item') item.fractured = true;
    else return false;
    return true;
  };
  const lastText = sections.map((s) => s.some((l) => !flagOf(l))).lastIndexOf(true);
  sections.forEach((lines, i) => {
    const rest = lines.filter((l) => !flagOf(l));
    if (rest.length === 0) return;
    const first = rest[0];
    if (/^Requires:|^Requirements:/i.test(first)) item.requires = readRequires(rest.join(', '));
    else if (/^Item Level:/i.test(first)) item.itemLevel = Number(/(\d+)/.exec(first)?.[1] ?? 0) || null;
    else if (/^Sockets:/i.test(first)) item.sockets = first.replace(/^Sockets:/i, '').split(/[\s-]+/).filter((t) => /^[A-Za-z]$/.test(t)).length;
    else if (/^Grants Skill:/i.test(first)) item.grantedSkills.push(...rest.map((l) => l.replace(/^Grants Skill:\s*/i, '')));
    else if (rest.every((l) => /^[A-Z][A-Za-z' ]+:\s+[^:]+$/.test(l))) {
      for (const l of rest) {
        const [name, ...v] = l.split(':');
        const value = v.join(':').trim();
        item.properties.push({ name, value: value.replace(/\s*\(augmented\)$/i, ''), augmented: /\(augmented\)$/i.test(value) });
        if (name === 'Quality') item.quality = toNum(/-?\d[\d,]*(?:\.\d+)?/.exec(value)?.[0] ?? '0');
      }
    } else if (item.rarity === 'unique' && i === lastText && !rest.some((l) => /\d|^\{|\)$/.test(l))) item.flavour.push(...rest);
    else if (parseMods(rest, item.mods)) item.advanced = true;
  });
  if (rarity === 'rare' || rarity === 'unique') item.baseType = names[1] ?? names[0] ?? null;
  else if (rarity === 'normal') item.baseType = names[0] ?? null;
  if (item.baseType) item.base = matchBase(item.baseType, true, bases);
  else if (rarity === 'magic' && item.name) item.base = matchBase(item.name, false, bases);
  if (item.base && !item.baseType) item.baseType = item.base.name;
  if (item.advanced) item.affixes = { prefix: item.mods.filter((m) => m.slot === 'prefix').length, suffix: item.mods.filter((m) => m.slot === 'suffix').length };
  return item;
}
