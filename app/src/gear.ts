// P10f: a snapshot of the items a build wears, read from the Path of Building 2 build that the user pasted: slot, name, base, rarity,
// quality, Armour / Evasion / Energy Shield / Ward and the mod lines. Text and numbers only, never the code. Nothing is guessed.
// The paste-an-item compare (P10g) reads it to find the item that the pasted one would replace.
export type GearKind = 'implicit' | 'explicit' | 'enchant' | 'rune' | 'crafted' | 'fractured' | 'desecrated';
export interface GearLine { text: string; kind: GearKind }
export interface GearItem {
  slot: string; name: string; base: string; rarity: string; quality: number; itemLevel: number | null;
  armour: number | null; evasion: number | null; energyShield: number | null; ward: number | null;
  runes: string[]; corrupted: boolean; lines: GearLine[];
}
export const GEAR_MAX_ITEMS = 32; // VS4: was 24, so socketed jewels are not cut off by many flasks and charms
export const GEAR_MAX_LINES = 30;
const KINDS: GearKind[] = ['implicit', 'explicit', 'enchant', 'rune', 'crafted', 'fractured', 'desecrated'];
const TAGGED: GearKind[] = ['rune', 'enchant', 'crafted', 'fractured', 'desecrated']; // when two tags are on one line, the first one listed wins

const unescapeXml = (s: string): string => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
const attr = (s: string, name: string): string | undefined => {
  const v = new RegExp(`\\b${name}="([^"]*)"`).exec(s)?.[1];
  return v === undefined ? undefined : unescapeXml(v);
};
const num = (rows: string[], label: string): number | null => {
  const row = rows.find((l) => l.startsWith(`${label}:`));
  const v = row === undefined ? NaN : Number(row.slice(label.length + 1).replace(/\(.*$/, '').trim());
  return Number.isFinite(v) ? v : null;
};

function readItem(slot: string, body: string): GearItem {
  const rows = unescapeXml(body.replace(/<[^>]*>/g, '')).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rarity = (rows[0] ?? '').replace(/^Rarity:\s*/, '').toUpperCase().slice(0, 12);
  const named = rarity === 'UNIQUE' || rarity === 'RARE';
  const at = rows.findIndex((l) => /^Implicits:/.test(l));
  const head = at < 0 ? rows : rows.slice(0, at);
  const implicits = at < 0 ? 0 : Number(rows[at].split(':')[1]) || 0;
  const variant = rows.find((l) => l.startsWith('Selected Variant:'))?.split(':')[1]?.trim();
  const lines: GearLine[] = [];
  let corrupted = false;
  (at < 0 ? [] : rows.slice(at + 1)).forEach((row, i) => {
    const tags = row.match(/^(\{[^}]*\})*/)?.[0] ?? '';
    const v = /\{variant:([\d,]+)\}/.exec(tags);
    if (v && !(variant && v[1].split(',').includes(variant))) return;
    const text = row.slice(tags.length).trim();
    if (text === 'Corrupted') { corrupted = true; return; }
    const tag = TAGGED.find((k) => tags.includes(`{${k}}`));
    if (text && lines.length < GEAR_MAX_LINES) lines.push({ text: text.slice(0, 140), kind: tag ?? (i < implicits ? 'implicit' : 'explicit') });
  });
  return {
    slot: slot.slice(0, 40), name: (rows[1] ?? '').slice(0, 60), base: (rows[named ? 2 : 1] ?? '').slice(0, 60), rarity,
    quality: num(head, 'Quality') ?? 0, itemLevel: num(head, 'Item Level'),
    armour: num(head, 'Armour'), evasion: num(head, 'Evasion'), energyShield: num(head, 'Energy Shield'), ward: num(head, 'Runic Ward'),
    runes: head.filter((l) => l.startsWith('Rune:')).map((l) => l.slice(5).trim().slice(0, 60)).slice(0, 6), corrupted, lines,
  };
}

// The items in the active item set (both weapon sets, flasks and charms too) and the jewels in allocated sockets, in the build's slot order.
export function findGear(xml: string): GearItem[] {
  const items = /<Items\b([^>]*)>([\s\S]*?)<\/Items>/.exec(xml);
  if (!items) return [];
  const byId = new Map<string, string>();
  for (const m of items[2].matchAll(/<Item\b([^>]*)>([\s\S]*?)<\/Item>/g)) byId.set(attr(m[1], 'id') ?? '', m[2]);
  const sets = [...items[2].matchAll(/<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/g)];
  const set = sets.find((m) => attr(m[1], 'id') === attr(items[1], 'activeItemSet')) ?? sets[0];
  if (!set) return [];
  const out: GearItem[] = [];
  const add = (slot: string, id: string | undefined): void => {
    const body = id && id !== '0' ? byId.get(id) : undefined;
    if (body !== undefined && out.length < GEAR_MAX_ITEMS) out.push(readItem(slot, body));
  };
  for (const m of set[2].matchAll(/<Slot\b([^>]*?)\/?>/g)) add(attr(m[1], 'name') ?? '', attr(m[1], 'itemId'));
  const tree = /<Tree\b([^>]*)>/.exec(xml);
  const specs = [...xml.matchAll(/<Spec\b([^>]*?)(?:\/>|>([\s\S]*?)<\/Spec>)/g)];
  const spec = specs[(Number(tree ? attr(tree[1], 'activeSpec') : 1) || 1) - 1] ?? specs[0];
  if (spec) {
    const alloc = new Set((attr(spec[1], 'nodes') ?? '').split(','));
    for (const s of (spec[2] ?? '').matchAll(/<Socket\b([^>]*?)\/?>/g)) if (alloc.has(attr(s[1], 'nodeId') ?? '-')) add('Jewel socket', attr(s[1], 'itemId'));
  }
  return out;
}

const text = (v: unknown, n: number): string => (typeof v === 'string' ? v.slice(0, n) : '');
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// A saved character's items, cleaned. Missing (undefined) means the build was imported before 0.21.22: import it again.
export function cleanGear(raw: unknown): GearItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter((g): g is Record<string, unknown> => !!g && typeof g === 'object' && typeof (g as GearItem).slot === 'string' && (g as GearItem).slot !== '').slice(0, GEAR_MAX_ITEMS).map((g) => ({
    slot: text(g.slot, 40), name: text(g.name, 60), base: text(g.base, 60), rarity: text(g.rarity, 12), quality: numOrNull(g.quality) ?? 0, itemLevel: numOrNull(g.itemLevel),
    armour: numOrNull(g.armour), evasion: numOrNull(g.evasion), energyShield: numOrNull(g.energyShield), ward: numOrNull(g.ward),
    runes: Array.isArray(g.runes) ? g.runes.filter((r): r is string => typeof r === 'string').slice(0, 6).map((r) => r.slice(0, 60)) : [], corrupted: g.corrupted === true,
    lines: Array.isArray(g.lines)
      ? g.lines.filter((l): l is GearLine => !!l && typeof (l as GearLine).text === 'string' && KINDS.includes((l as GearLine).kind)).slice(0, GEAR_MAX_LINES).map((l) => ({ text: l.text.slice(0, 140), kind: l.kind }))
      : [],
  }));
}
