// Reads a Path of Building 2 share code that the user pastes. Nothing is fetched: the code is unpacked in the browser.
export interface Character {
  schema: 1;
  source: string;
  importedAt: string;
  className: string;
  ascendancy: string;
  level: number;
  mainSkill: string | null;
  treeVersion?: string | null; // passive tree version from the code, e.g. 0_5; missing for a build imported before 0.12.0
  targetVersion?: string | null;
  stats: Record<string, number>;
}

export const STAT_LABELS: Array<[string, string]> = [
  ['TotalDPS', 'Total DPS'], ['CombinedDPS', 'Combined DPS'], ['FullDPS', 'Full DPS'], ['Life', 'Life'],
  ['EnergyShield', 'Energy Shield'], ['Mana', 'Mana'], ['Spirit', 'Spirit'], ['Armour', 'Armour'], ['Evasion', 'Evasion'],
  ['FireResist', 'Fire resistance'], ['ColdResist', 'Cold resistance'], ['LightningResist', 'Lightning resistance'],
  ['ChaosResist', 'Chaos resistance'], ['TotalEHP', 'Effective hit points'],
];
const STAT_NAMES = STAT_LABELS.map(([k]) => k);
const MAX_CODE = 400_000;
const MAX_XML = 6_000_000;
const SOURCE = 'Path of Building 2 code';

const unescapeXml = (s: string): string =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');

function attrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([A-Za-z_][\w.-]*)="([^"]*)"/g)) out[m[1]] = unescapeXml(m[2]);
  return out;
}

// Turns the pasted text into the build XML. The code is URL-safe base64 of zlib-compressed XML.
export async function unpackCode(input: string): Promise<string> {
  const text = input.trim();
  if (!text) throw new Error('Paste a Path of Building 2 code first.');
  if (/^https?:\/\//i.test(text)) throw new Error('That is a web link. Paste the code itself: in Path of Building 2 use Import/Export Build, then Generate, then Copy.');
  if (text.length > MAX_CODE) throw new Error('That text is too long to be a build code.');
  const b64 = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new Error('That does not look like a Path of Building code.');
  let bin: string;
  try {
    bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  } catch {
    throw new Error('That does not look like a Path of Building code.');
  }
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unpack build codes. Use a current Chrome, Edge or Firefox.');
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  let tooBig = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_XML) {
        tooBig = true;
        await reader.cancel();
        break;
      }
      parts.push(value);
    }
  } catch {
    throw new Error('That is not a Path of Building code: it could not be unpacked.');
  }
  if (tooBig) throw new Error('That build code unpacks to far too much data.');
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return new TextDecoder().decode(all);
}

function findMainSkill(xml: string, mainGroup: number): string | null {
  const skills = /<Skills\b([^>]*)>/.exec(xml);
  let text = xml.slice(skills ? skills.index : 0);
  const active = skills ? attrs(skills[1]).activeSkillSet : undefined;
  for (const m of text.matchAll(/<SkillSet\b([^>]*)>([\s\S]*?)<\/SkillSet>/g)) {
    if (attrs(m[1]).id === active) {
      text = m[2];
      break;
    }
  }
  const group = text.split(/<Skill\s/).slice(1)[mainGroup - 1];
  if (!group) return null;
  for (const g of group.split('</SkillSet>')[0].matchAll(/<Gem\b([^>]*)>/g)) {
    const a = attrs(g[1]);
    if (a.nameSpec && !(a.skillId || '').startsWith('Support') && !a.nameSpec.startsWith('Support')) return a.nameSpec.slice(0, 60);
  }
  return null;
}

const version = (s: unknown): string | null => (typeof s === 'string' && /^[\w.]{1,12}$/.test(s) ? s : null);

// The passive tree version of the active spec (the first spec when it is not named).
function findTreeVersion(xml: string): string | null {
  const tree = /<Tree\b([^>]*)>/.exec(xml);
  const specs = [...xml.matchAll(/<Spec\b([^>]*)>/g)].map((m) => attrs(m[1]).treeVersion);
  return version(specs[(Number(tree ? attrs(tree[1]).activeSpec : 1) || 1) - 1] ?? specs[0]);
}

// Reads the build XML that Path of Building 2 saved. Only a few named stats are kept; nothing is guessed.
export function parsePobXml(xml: string, now: Date = new Date()): Character {
  if (!/<PathOfBuilding2[\s>]/.test(xml)) {
    if (/<PathOfBuilding[\s>]/.test(xml)) throw new Error('That is a Path of Building 1 code (Path of Exile 1). Export it from Path of Building 2.');
    throw new Error('That code is not a Path of Building 2 build.');
  }
  const build = /<Build\b([^>]*)>/.exec(xml);
  if (!build) throw new Error('The build has no character data.');
  const a = attrs(build[1]);
  const level = Number(a.level);
  if (!a.className || !Number.isInteger(level) || level < 1 || level > 100) throw new Error('The build has no class or level.');
  const stats: Record<string, number> = {};
  for (const m of xml.matchAll(/<PlayerStat\b([^>]*)>/g)) {
    const s = attrs(m[1]);
    const v = Number(s.value);
    if (STAT_NAMES.includes(s.stat) && Number.isFinite(v) && !(s.stat in stats)) stats[s.stat] = v;
  }
  const none = (s: string | undefined): string => (!s || s === 'None' ? '' : s.slice(0, 40));
  return {
    schema: 1,
    source: SOURCE,
    importedAt: now.toISOString(),
    className: a.className.slice(0, 40),
    ascendancy: none(a.ascendClassName),
    level,
    mainSkill: findMainSkill(xml, Number(a.mainSocketGroup) || 1),
    treeVersion: findTreeVersion(xml),
    targetVersion: version(a.targetVersion),
    stats,
  };
}

export async function importPobCode(code: string): Promise<Character> {
  return parsePobXml(await unpackCode(code));
}

const num = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// The text shown on the dashboard for one row, or "--" when the build did not contain it.
export function statValue(c: Character | null, label: string): string {
  if (!c) return '--';
  const s = c.stats;
  const pick = (...keys: string[]): string => {
    const k = keys.find((x) => x in s);
    return k ? num(s[k]) : '--';
  };
  switch (label) {
    case 'Damage (DPS)': return pick('TotalDPS', 'CombinedDPS', 'FullDPS');
    case 'Life': return pick('Life');
    case 'Energy Shield': return pick('EnergyShield');
    case 'Mana': return pick('Mana');
    case 'Spirit': return pick('Spirit');
    case 'Armour': return pick('Armour');
    case 'Evasion': return pick('Evasion');
    case 'Resistances': {
      if (!('FireResist' in s && 'ColdResist' in s && 'LightningResist' in s)) return '--';
      return [s.FireResist, s.ColdResist, s.LightningResist, s.ChaosResist ?? 0].map(num).join(' / ');
    }
    default: return '--';
  }
}

const KEY = 'poe2app.character';
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function saveCharacter(c: Character, store: Store | null = browserStore()): boolean {
  if (!store) return false;
  try {
    store.setItem(KEY, JSON.stringify(c));
    return true;
  } catch {
    return false;
  }
}

export function loadCharacter(store: Store | null = browserStore()): Character | null {
  if (!store) return null;
  try {
    const raw = JSON.parse(store.getItem(KEY) ?? 'null') as Partial<Character> | null;
    if (!raw || raw.schema !== 1 || typeof raw.className !== 'string' || typeof raw.level !== 'number' || !raw.stats) return null;
    const stats: Record<string, number> = {};
    for (const k of STAT_NAMES) if (Number.isFinite(raw.stats[k])) stats[k] = raw.stats[k];
    const text = (v: unknown, n: number): string => (typeof v === 'string' ? v.slice(0, n) : '');
    return {
      schema: 1, source: SOURCE, importedAt: text(raw.importedAt, 40), className: text(raw.className, 40), ascendancy: text(raw.ascendancy, 40),
      level: raw.level, mainSkill: text(raw.mainSkill, 60) || null, stats,
      treeVersion: version(raw.treeVersion), targetVersion: version(raw.targetVersion),
    };
  } catch {
    return null;
  }
}

export function clearCharacter(store: Store | null = browserStore()): void {
  try {
    store?.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
