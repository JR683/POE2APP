// P10e: a pasted weapon against the imported build's weapon, with the same weapon rules as the Offence tab. Pure; nothing is guessed.
import type { MechanicsPack } from './defence/types';
import type { ItemBase } from './gameDataLib';
import type { ParsedItem } from './itemParser';
import { sumChanges, sumLines } from './itemStats';
import type { SumChange } from './itemStats';
import { weaponBaseOf } from './offence/bases';
import type { Offence } from './offence/skills';
import { WEAPON_DMG, weaponStats } from './offence/weapon';
import type { WeaponStats } from './offence/weapon';
import { levelValue } from './skillDataLib';
import type { SkillData, SkillEntry } from './skillDataLib';

export type VsKind = 'ok' | 'no-character' | 'no-weapon' | 'no-game-data' | 'old-game-data' | 'ambiguous-base' | 'unknown-base' | 'not-a-weapon' | 'no-rules';
export type VsTone = 'better' | 'mixed' | 'worse' | 'unknown';
export const SAME_BELOW = 2; // percent: a change smaller than this counts as about the same

export interface WeaponSide {
  name: string; base: string; twoHanded: boolean; totalDps: number; physicalDps: number; elementalDps: number; attackRate: number; critChance: number;
  ranges: { type: string; min: number; max: number }[];
}
export interface VsSkill { name: string; level: number | null; state: 'lose' | 'gain' | 'same'; main: boolean }
export interface VsLine { state: 'lose' | 'gain' | 'same' | 'change'; line: string; was: string | null; note: string | null }
export interface VsVerdict { tone: VsTone; label: string; headline: string; text: string }
export interface WeaponCompare {
  kind: VsKind; reason: string | null; now: WeaponSide | null; next: WeaponSide | null;
  change: { total: number | null; physical: number | null; elemental: number | null; attackRate: number | null; critChance: number | null };
  skills: VsSkill[]; mainSkill: string | null; mainLost: boolean; lines: VsLine[]; stats: SumChange[];
  handNote: string | null; offhandLost: boolean; verdict: VsVerdict; maths: string[]; source: 'header' | 'lines' | null;
}
export interface WeaponCompareInput { offence: Offence | null | undefined; item: ParsedItem; bases: ItemBase[]; pack: MechanicsPack | null; patch?: string; weaponSkill?: boolean | null; skillData?: SkillData | null }

const LABELS: Record<VsTone, string> = { better: 'Better for your build', mixed: 'Mixed', worse: 'Worse for your build', unknown: "Can't tell" };
const NONE = { total: null, physical: null, elemental: null, attackRate: null, critChance: null };
const pct = (a: number, b: number): number | null => (a > 0 ? Math.floor((b / a - 1) * 1000 + 0.5) / 10 : null);
const norm = (l: string): string => l.replace(/\(augmented\)/gi, '').replace(/\s+/g, ' ').trim();
const key = (l: string): string => norm(l).replace(/-?\d+(?:\.\d+)?/g, '#').toLowerCase();
const GRANT = /^Grants Skill:\s*(?:Level\s+(\d+)\s+)?(.+)$/i;
const grants = (lines: string[]): { name: string; level: number | null }[] =>
  lines.map((l) => GRANT.exec(norm(l))).filter((m): m is RegExpExecArray => !!m).map((m) => ({ name: m[2].trim(), level: m[1] ? Number(m[1]) : null }));

const unknown = (kind: VsKind, reason: string): WeaponCompare => ({
  kind, reason, now: null, next: null, change: NONE, source: null, skills: [], mainSkill: null, mainLost: false, lines: [], stats: [], handNote: null, offhandLost: false, maths: [],
  verdict: { tone: 'unknown', label: LABELS.unknown, headline: "Can't tell", text: reason },
});

const side = (name: string, base: string, twoHanded: boolean, s: WeaponStats): WeaponSide => ({
  name, base, twoHanded, totalDps: s.totalDps, physicalDps: s.physicalDps, elementalDps: s.elementalDps, attackRate: s.attackRate, critChance: s.critChance,
  ranges: WEAPON_DMG.filter((t) => s.damage[t]).map((t) => ({ type: t, min: s.damage[t]!.min, max: s.damage[t]!.max })),
});

function lineList(now: string[], next: string[], a: WeaponStats, b: WeaponStats): VsLine[] {
  const rest = (lines: string[], s: WeaponStats): string[] => {
    const used = s.used.map((u) => norm(u.line));
    return lines.map(norm).filter((l) => l && !/^(Selected Variant|Corrupted$|Mirrored$|Unidentified$)/i.test(l) && !GRANT.test(l) && !used.includes(l));
  };
  const note = (l: string): string | null => (/^Bonded:/i.test(l) ? 'needs the matching second item' : sumLines([l]).counted.length ? null : LEVEL.test(norm(l)) ? 'skill level: in the verdict when it applies' : 'not worked out');
  const out: VsLine[] = [];
  const left = rest(next, b);
  for (const l of rest(now, a)) {
    const i = left.findIndex((x) => key(x) === key(l));
    if (i < 0) { out.push({ state: 'lose', line: l, was: null, note: note(l) }); continue; }
    const x = left.splice(i, 1)[0];
    out.push({ state: x === l ? 'same' : 'change', line: x, was: x === l ? null : l, note: note(x) });
  }
  out.push(...left.map((l): VsLine => ({ state: 'gain', line: l, was: null, note: note(l) })));
  const order = { lose: 0, gain: 1, change: 2, same: 3 };
  return out.map((v, i) => ({ v, i })).sort((p, q) => order[p.v.state] - order[q.v.state] || p.i - q.i).map((p) => p.v);
}

function verdict(c: number | null, main: string | null, weapon: string, others: string[], off: string | null): VsVerdict {
  const up = c !== null && c >= SAME_BELOW;
  const down = c !== null && c <= -SAME_BELOW;
  const problem = main ? 'you lose your main skill' : off ? 'it takes your off hand' : others.length ? 'you lose a skill' : null;
  const base = up ? 'More damage' : down ? 'Less damage' : 'About the same damage';
  const headline = problem ? (up ? `${base}, but ${problem}` : down ? `${base}, and ${problem}` : problem[0].toUpperCase() + problem.slice(1)) : base;
  const tone: VsTone = c === null ? 'unknown' : problem ? (up ? 'mixed' : 'worse') : up ? 'better' : down ? 'worse' : 'mixed';
  const parts = [c === null ? 'Your weapon has no damage to compare with.' : up || down ? `This weapon hits ${Math.abs(Math.round(c))}% ${up ? 'harder' : 'softer'} on paper.` : 'This weapon does about the same damage on paper.'];
  if (main) parts.push(`${main} only comes with ${weapon}.`);
  const more = others.filter((n) => n !== main);
  if (more.length) parts.push(`You would also lose ${more.join(', ')}.`);
  if (off) parts.push(`It takes both hands, so ${off} would have to go. That is not counted in this number.`);
  return { tone, label: LABELS[tone], headline: c === null ? "Can't tell" : headline, text: parts.join(' ') };
}

// P11: a pasted weapon's header lines are the game's final numbers (hidden base damage too). Null when there are none.
export interface WeaponHeader { ranges: { type: string; min: number; max: number }[]; attackRate: number; critChance: number; physicalDps: number; elementalDps: number; totalDps: number }
const HEAD_TYPES = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos', 'Elemental'];
const first = (v: string | undefined): number => Number(/\d+(?:\.\d+)?/.exec(v ?? '')?.[0] ?? NaN);
export function weaponHeader(item: ParsedItem): WeaponHeader | null {
  const prop = (n: string): string | undefined => item.properties.find((p) => p.name.toLowerCase() === n.toLowerCase())?.value;
  const aps = first(prop('Attacks per Second'));
  const crit = first(prop('Critical Hit Chance'));
  const ranges: WeaponHeader['ranges'] = [];
  for (const t of HEAD_TYPES) {
    for (const m of (prop(`${t} Damage`) ?? '').matchAll(/(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)(?:\s*\((\w+)\))?/g)) {
      const tag = (m[3] ?? '').toLowerCase();
      ranges.push({ type: t !== 'Elemental' ? t.toLowerCase() : ['fire', 'cold', 'lightning'].includes(tag) ? tag : 'elemental', min: Number(m[1]), max: Number(m[2]) });
    }
  }
  if (!(aps > 0) || ranges.length === 0) return null;
  const dps = (f: (type: string) => boolean): number => ranges.filter((r) => f(r.type)).reduce((s, r) => s + ((r.min + r.max) / 2) * aps, 0);
  const physicalDps = dps((t) => t === 'physical');
  const totalDps = dps(() => true);
  return { ranges, attackRate: aps, critChance: crit >= 0 ? crit : 0, physicalDps, elementalDps: totalDps - physicalDps - dps((t) => t === 'chaos'), totalDps };
}
const headSide = (name: string, base: string, twoHanded: boolean, h: WeaponHeader): WeaponSide => ({
  name, base, twoHanded, totalDps: h.totalDps, physicalDps: h.physicalDps, elementalDps: h.elementalDps, attackRate: h.attackRate, critChance: h.critChance, ranges: h.ranges,
});
// Stand-in base: finds the mod lines the header already holds.
const NO_BASE = { physMin: 0, physMax: 0, attackTimeMs: 1000, critPct: 0 };

// P11: true for a weapon attack, false for a non-attack item skill (Harbinger of Madness), null when unknown.
export function mainUsesWeapon(o: Offence | null | undefined, data: SkillData | null | undefined): boolean | null {
  const g = o ? o.groups[o.main - 1] : undefined;
  if (!g || !data) return null;
  if (data.skills.some((s) => s.name === g.name)) return true;
  const it = (data.itemSkills ?? []).find((s) => s.name === g.name);
  return it ? (it.kind === 'attack' ? null : false) : null;
}
function skillGuard(v: VsVerdict, main: string | null, lost: boolean): VsVerdict {
  if (!main || v.tone === 'unknown') return v;
  const text = `${main} is not one of the weapon attacks the app knows, so weapon damage may not change it. ${v.text}`;
  return lost
    ? { tone: 'worse', label: LABELS.worse, headline: 'You lose your main skill', text }
    : { tone: 'unknown', label: LABELS.unknown, headline: 'Weapon damage may not matter for your main skill', text };
}
// P11c: "+N to Level of all Attack Skills" (every skill in skills.json is a weapon attack) and "... Melee Skills" (only for a skill whose
// weapons are all melee weapons; talisman, spear, bow and crossbow skills are left out, as skills.json has no tags) raise the main skill's level.
const LEVEL = /^\+?(-?\d+) to Level of all (Attack|Melee) Skills$/i;
const MELEE = ['One Hand Mace', 'Two Hand Mace', 'One Hand Sword', 'Two Hand Sword', 'One Hand Axe', 'Two Hand Axe', 'Dagger', 'Claw', 'Flail', 'Staff'];
export function levelGain(lines: string[], s: SkillEntry): number {
  let n = 0;
  for (const l of lines) {
    const m = LEVEL.exec(norm(l));
    if (m && (m[2].toLowerCase() === 'attack' || s.weapons.every((w) => MELEE.includes(w)))) n += Number(m[1]);
  }
  return n;
}
const withLevel = (note: string | null, v: VsVerdict): VsVerdict => (note ? { ...v, text: `${v.text} ${note}` } : v);

export function compareWeapon(i: WeaponCompareInput): WeaponCompare {
  const o = i.offence;
  const w = o ? o.weapon : null;
  if (!o) return unknown('no-character', 'This build was imported before skills and weapons were kept. Import it again to compare.');
  if (!w) return unknown('no-weapon', 'There is no weapon in the weapon set that the main skill uses, so there is nothing to compare with.');
  if (i.bases.length === 0) return unknown('no-game-data', 'Game data (item bases) has not been imported yet.');
  const item = i.item;
  const nextRows = i.bases.filter((b) => b.name === item.baseType);
  const nowRows = i.bases.filter((b) => b.name === w.base);
  if (nextRows.length === 0) return unknown('unknown-base', `The game data has no base called ${item.baseType ?? 'for this item'}.`);
  if (!nextRows.some((b) => b.weapon)) return unknown('not-a-weapon', `${item.baseType} is not a weapon with attack damage, so there is no weapon DPS to compare.`);
  if (nowRows.length === 0) return unknown('unknown-base', `The game data has no base called ${w.base}, so your own weapon cannot be worked out.`);
  const nowBase = weaponBaseOf(i.bases, w.base);
  const nextBase = weaponBaseOf(i.bases, item.baseType as string);
  const hb = weaponHeader(i.item);
  // P11b: a base name with several versions (one per unique) is named as such.
  const many = (n: string): number => new Set(i.bases.filter((b) => b.name === n && b.weapon).map((b) => JSON.stringify(b.weapon))).size;
  const vague = (n: string, mine: boolean): WeaponCompare => (many(n) > 1
    ? unknown('ambiguous-base', `The game data has ${many(n)} versions of ${n} with different base numbers (one per unique), so the app cannot tell which one ${mine ? 'you wear.' : 'this is. Copy it in the game with Ctrl+C so its damage lines come along.'}`)
    : unknown('old-game-data', 'The saved game data has no clear weapon numbers for one of the two bases.'));
  if (!nowBase) return vague(w.base, true);
  if (!nextBase && !hb) return vague(item.baseType as string, false);
  const nextLines = [...item.mods.flatMap((m) => m.text.split(' / ')), ...item.grantedSkills.map((g) => `Grants Skill: ${g}`)];
  const a = i.pack ? weaponStats({ quality: w.quality, lines: w.lines }, nowBase, i.pack, i.patch) : null;
  const b = i.pack ? weaponStats({ quality: item.quality ?? 0, lines: nextLines }, nextBase ?? NO_BASE, i.pack, i.patch) : null;
  if (!a || !b) return unknown('no-rules', 'The rule pack with the weapon rules could not be loaded.');

  const twoNow = nowRows[0].tags.includes('twohand');
  const twoNext = nextRows[0].tags.includes('twohand');
  const now = side(w.name, w.base, twoNow, a);
  const next = hb ? headSide(item.name || (item.baseType as string), item.baseType as string, twoNext, hb) : side(item.name || (item.baseType as string), item.baseType as string, twoNext, b);
  const group = o.groups[o.main - 1];
  const mainName = group && group.enabled ? group.name : null;
  const gained = grants(nextLines);
  const own = new Map<string, number | null>();
  for (const g of o.groups) if (g.enabled && g.source && g.slot === w.slot) own.set(g.name, g.level);
  for (const g of grants(w.lines)) if (!own.has(g.name)) own.set(g.name, g.level);
  const skills: VsSkill[] = [...own].map(([name, level]) => ({ name, level, state: gained.some((g) => g.name === name) ? 'same' : 'lose', main: name === mainName }));
  for (const g of gained) if (!own.has(g.name)) skills.push({ ...g, state: 'gain', main: false });
  skills.sort((p, q) => Number(q.main) - Number(p.main) || p.name.localeCompare(q.name));
  const lost = skills.filter((s) => s.state === 'lose');
  const mainLost = lost.some((s) => s.main);
  const offhandLost = twoNext && !twoNow && !!o.offhand;
  const entry = i.skillData && mainName && !mainLost ? i.skillData.skills.find((s) => s.name === mainName) : undefined;
  const lvNow = entry && group ? group.level + levelGain(w.lines, entry) : 0;
  const lvNext = entry && group ? group.level + levelGain(nextLines, entry) : 0;
  const pctAt = (lv: number): number => (entry ? Math.round(levelValue(entry.mult, lv) * 100) : 0);
  const levelNote = entry && lvNow !== lvNext ? `Skill level: ${mainName} goes from level ${lvNow} to ${lvNext}, so its hit multiplier goes from ${pctAt(lvNow)}% to ${pctAt(lvNext)}% (not in the weapon numbers above).` : null;
  const handNote = twoNext && !twoNow
    ? (o.offhand ? `This weapon is two-handed, so ${o.offhand.name} would have to go. Its numbers are not counted here.` : 'This weapon is two-handed. You have no off hand now, so nothing is lost.')
    : !twoNext && twoNow ? 'This weapon is one-handed, so you could add an off hand. That gain is not counted here.' : null;
  const change = { total: pct(now.totalDps, next.totalDps), physical: pct(now.physicalDps, next.physicalDps), elemental: pct(now.elementalDps, next.elementalDps), attackRate: pct(now.attackRate, next.attackRate), critChance: pct(now.critChance, next.critChance) };
  const line = (s: WeaponSide, n: number): string =>
    `${s.name}: ${s.ranges.map((r) => `${r.min}-${r.max} ${r.type}`).join(' + ') || 'no damage'}, ${s.attackRate.toFixed(2)} a second, ${s.critChance.toFixed(2)}% crit, ${s.totalDps.toFixed(1)} damage a second, ${n} lines counted`;
  return {
    kind: 'ok', reason: null, now, next, change, skills, mainSkill: mainName, mainLost, handNote, offhandLost,
    lines: lineList(w.lines, nextLines, a, b), stats: sumChanges(sumLines(w.lines).sums, sumLines(nextLines).sums),
    verdict: withLevel(levelNote, skillGuard(verdict(change.total, mainLost ? mainName : null, w.name, lost.map((s) => s.name), offhandLost ? o.offhand!.name : null), i.weaponSkill === false ? mainName : null, mainLost || offhandLost)),
    maths: [line(now, a.used.length), `${line(next, b.used.length)}, ${hb ? "read from the item's own header (final numbers: quality, runes and hidden base damage included)" : 'worked out from its mod lines and the base (no damage header in the pasted text)'}`],
    source: hb ? 'header' : 'lines',
  };
}
