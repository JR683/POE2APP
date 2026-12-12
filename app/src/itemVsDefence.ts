// P10g: a pasted armour piece, belt, ring or amulet against the item you wear in that slot: its resistance, life, mana and energy shield lines
// are applied to the imported defence numbers and run through the defence engine before and after. Pure; nothing is fetched or guessed.
import { findRule } from './defence/pack';
import { isDefenceModLine } from './defence/mods';
import type { ModLine } from './defence/mods';
import { DAMAGE_TYPES, RES_TYPES } from './defence/types';
import type { Confidence, DmgType, MechanicsPack, ResType } from './defence/types';
import { buildDefenceView, defaultInput } from './defence/view';
import type { DefenceView } from './defence/view';
import type { ItemBase } from './gameDataLib';
import type { GearItem, GearKind, GearLine } from './gear';
import type { ParsedItem } from './itemParser';
import { sumChanges, sumLines } from './itemStats';
import type { ItemSums, SumChange } from './itemStats';
import type { VsTone, VsVerdict } from './itemVsBuild';
import { weaponBaseOf } from './offence/bases';
import { weaponStats } from './offence/weapon';
import { OFFHAND, offNotes, offSlot, offhandGuard, offhandView } from './vsOffhand';
import type { OffhandView } from './vsOffhand';
import { jewelBase, jewelLabel } from './vsJewels';

export type DefKind = 'ok' | 'no-character' | 'no-defence' | 'no-gear' | 'unknown-base' | 'not-supported' | 'no-rules';
export const DEF_SAME_BELOW = 5; // percent: a biggest-hit change smaller than this counts as the same
export interface DefLine { state: 'lose' | 'gain' | 'same' | 'change'; line: string; was: string | null; kind: GearKind; note: string | null }
export interface DefOption {
  slot: string; worn: { name: string; base: string; rarity: string } | null; changed: boolean;
  resists: { type: ResType; now: number; next: number; overNow: number; overNext: number; max: number }[];
  maxHits: { type: DmgType; now: number; next: number; change: number | null; weakestNow: boolean; weakestNext: boolean }[];
  pools: { life: [number, number]; energyShield: [number, number]; mana: [number, number] };
  stats: SumChange[]; lines: DefLine[]; bases: { label: string; now: number | null; next: number | null }[]; verdict: VsVerdict; confidence: Confidence;
  offhand?: OffhandView; // VS2: shields, bucklers, foci and quivers
  jewel?: { label: string }; // VS4: the socket picker chip
}
export interface DefenceCompare { kind: DefKind; reason: string | null; item: { name: string; base: string; itemClass: string } | null; options: DefOption[]; pick: number; verdict: VsVerdict; notCounted: string[] }
export interface DefenceCharacter { level: number; defence?: Record<string, number>; config?: Record<string, boolean | number>; defenceMods?: ModLine[]; gear?: GearItem[]; offence?: { weaponSet: 1 | 2; weapon: { name: string; base: string; quality: number; lines: string[] } | null } | null }
export interface DefenceCompareInput { character: DefenceCharacter | null | undefined; item: ParsedItem; bases: ItemBase[]; pack: MechanicsPack | null }

export const DEF_NOT_COUNTED = [
  'Your passive tree and skill supports', 'The rest of your gear and the enemy', 'Percent bonuses on life, mana, energy shield, armour and evasion (flat lines are added as they read)',
  'Base armour, evasion, energy shield and ward of the item (shown only)', 'Flat armour and evasion lines, movement speed, attributes (shown only); stun threshold lines (worked out)', 'Bonded runes (they need the matching second item)',
];
const LABELS: Record<VsTone, string> = { better: 'Better for your build', mixed: 'Mixed', worse: 'Worse for your build', unknown: "Can't tell" };
const PROPS: [string, string, 'armour' | 'evasion' | 'energyShield' | 'ward'][] = [['Armour', 'Armour', 'armour'], ['Evasion', 'Evasion Rating', 'evasion'], ['Energy Shield', 'Energy Shield', 'energyShield'], ['Runic Ward', 'Runic Ward', 'ward']];
const CLASSES = ['Body Armour', 'Helmet', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring', ...OFFHAND, 'Jewel'];
const no = (kind: DefKind, reason: string): DefenceCompare => ({ kind, reason, item: null, options: [], pick: 0, verdict: { tone: 'unknown', label: LABELS.unknown, headline: "Can't tell", text: reason }, notCounted: DEF_NOT_COUNTED });
const norm = (l: string): string => l.replace(/\(augmented\)/gi, '').replace(/\s+/g, ' ').trim();
const key = (l: string): string => norm(l).replace(/-?\d+(?:\.\d+)?/g, '#').toLowerCase();
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const pct = (a: number, b: number): number | null => (a > 0 ? Math.floor((b / a - 1) * 1000 + 0.5) / 10 : null);
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const n0 = (v: number): string => Math.round(v).toLocaleString('en-US');

function diffLines(now: GearLine[], next: GearLine[]): DefLine[] {
  const note = (l: string): string | null => (/^Bonded:/i.test(l) ? 'needs the matching second item' : sumLines([l]).counted.length || isDefenceModLine(l) ? null : 'not worked out');
  const keep = (g: GearLine): GearLine => ({ ...g, text: norm(g.text) });
  const ok = (g: GearLine): boolean => !!g.text && !/^(Corrupted|Mirrored|Unidentified)$/i.test(g.text);
  const left = next.map(keep).filter(ok);
  const out: DefLine[] = [];
  for (const g of now.map(keep).filter(ok)) {
    const i = left.findIndex((x) => key(x.text) === key(g.text));
    if (i < 0) { out.push({ state: 'lose', line: g.text, was: null, kind: g.kind, note: note(g.text) }); continue; }
    const x = left.splice(i, 1)[0];
    out.push({ state: x.text === g.text ? 'same' : 'change', line: x.text, was: x.text === g.text ? null : g.text, kind: x.kind, note: note(x.text) });
  }
  out.push(...left.map((x): DefLine => ({ state: 'gain', line: x.text, was: null, kind: x.kind, note: note(x.text) })));
  const order = { lose: 0, gain: 1, change: 2, same: 3 };
  return out.map((v, i) => ({ v, i })).sort((p, q) => order[p.v.state] - order[q.v.state] || p.i - q.i).map((p) => p.v);
}

// The defence numbers with the item's flat life, mana and energy shield and its resistances added. Over the cap stays over the cap.
function applied(def: Record<string, number>, d: ItemSums, capDefault: number): Record<string, number> {
  const out: Record<string, number> = { ...def, Life: (def.Life ?? 0) + d.life, Mana: (def.Mana ?? 0) + d.mana, EnergyShield: (def.EnergyShield ?? 0) + d.energyShield };
  for (const t of RES_TYPES) {
    const k = cap(t);
    const shown = fin(def[`${k}Resist`]) ? def[`${k}Resist`] : 0;
    const over = fin(def[`${k}ResistOverCap`]) ? def[`${k}ResistOverCap`] : 0;
    const max = (over > 0 ? shown : Math.max(capDefault, shown)) + d[`max${k}` as keyof ItemSums];
    out[`${k}Resist`] = Math.min(shown + over + d[t], max);
    out[`${k}ResistOverCap`] = Math.max(0, shown + over + d[t] - max);
  }
  return out;
}

function verdict(hits: DefOption['maxHits'], changed: boolean, pools: DefOption['pools']): VsVerdict {
  if (!changed) return { tone: 'unknown', label: LABELS.unknown, headline: "Can't tell", text: "None of this item's lines change your defence numbers in a way the app works out, so there is nothing to compare." };
  const drops = hits.filter((h) => h.change !== null && h.change <= -DEF_SAME_BELOW);
  const rises = hits.filter((h) => h.change !== null && h.change >= DEF_SAME_BELOW);
  const weak = (k: 'now' | 'next'): DefOption['maxHits'][number] => hits.reduce((x, y) => (y[k] < x[k] ? y : x));
  const [wn, wx] = [weak('now'), weak('next')];
  const w = pct(wn.now, wx.next);
  const tone: VsTone = w !== null && w <= -DEF_SAME_BELOW ? 'worse' : drops.length && rises.length ? 'mixed' : drops.length ? 'worse' : rises.length ? 'better' : 'mixed';
  const headline = tone === 'worse' ? (rises.length ? 'Your weakest spot gets weaker' : 'Less safe') : tone === 'better' ? 'Safer' : drops.length && rises.length ? 'Safer in places, weaker in others' : 'About the same';
  const list = (r: DefOption['maxHits']): string => r.map((h) => `${cap(h.type)} ${Math.abs(Math.round(h.change as number))}%`).join(', ');
  const parts: string[] = [];
  if (drops.length) parts.push(`Biggest hit you survive drops: ${list(drops)}.`);
  if (rises.length) parts.push(`Biggest hit you survive rises: ${list(rises)}.`);
  if (!drops.length && !rises.length) parts.push('The biggest hit you survive moves by less than 5% for every damage type.');
  parts.push(`Weakest damage type: ${cap(wn.type)} ${n0(wn.now)} before, ${cap(wx.type)} ${n0(wx.next)} after.`);
  for (const [name, p] of [['Life', pools.life], ['Energy Shield', pools.energyShield], ['Mana', pools.mana]] as const) {
    if (Math.round(p[1] - p[0]) !== 0) parts.push(`${name} goes ${p[1] > p[0] ? 'up' : 'down'} by ${Math.abs(Math.round(p[1] - p[0]))}.`);
  }
  return { tone, label: LABELS[tone], headline, text: parts.join(' ') };
}

// P11: a base defence move this big (percent of the bigger value, at least 20) is never Better or About the same.
export const BASE_BIG = 25;
export const baseMoves = (bases: DefOption['bases']): { label: string; now: number; next: number }[] =>
  bases.filter((b) => b.label !== 'Runic Ward').map((b) => ({ label: b.label, now: b.now ?? 0, next: b.next ?? 0 }))
    .filter((b) => Math.abs(b.next - b.now) >= 20 && Math.abs(b.next - b.now) * 100 >= Math.max(b.now, b.next) * BASE_BIG);
function baseGuard(v: VsVerdict, bases: DefOption['bases']): VsVerdict {
  const big = baseMoves(bases);
  if (!big.length) return v;
  const text = `${v.text} Base ${big.map((b) => `${b.label} ${n0(b.now)} to ${n0(b.next)}`).join(', ')}: not in the numbers above.`;
  if (v.tone !== 'better' && v.headline !== 'About the same') return { ...v, text };
  const down = big.some((b) => b.next < b.now);
  return { tone: 'mixed', label: LABELS.mixed, headline: `Base armour, evasion or energy shield ${down ? 'drops' : 'changes'} a lot`, text };
}
export function compareDefence(i: DefenceCompareInput): DefenceCompare {
  const c = i.character;
  const item = i.item;
  if (!c) return no('no-character', 'No character is imported yet. Import a Path of Building 2 code to compare.');
  const def = c.defence;
  if (!def || !fin(def.Life) || def.Life <= 0) return no('no-defence', 'This character was saved without defence numbers. Import the Path of Building 2 code again.');
  const base = (item.baseType ? i.bases.find((b) => b.name === item.baseType) : undefined) ?? jewelBase(item);
  if (!base) return no('unknown-base', `The game data has no base called ${item.baseType ?? 'for this item'}, so the app cannot tell which slot it goes in.`);
  if (!CLASSES.includes(base.itemClass)) return no('not-supported', `${base.itemClass} items are not compared with your defence yet. Armour pieces, belts, rings and amulets are.`);
  if (!c.gear) return no('no-gear', 'This character was saved before the worn items were kept. Import the Path of Building 2 code again.');
  const pack = i.pack;
  const capDefault = pack ? findRule(pack, 'res.cap_default')?.params.maxPct : undefined;
  if (!pack || !fin(capDefault)) return no('no-rules', 'The rule pack with the defence rules could not be loaded.');
  const off = OFFHAND.includes(base.itemClass);
  const set = c.offence ? c.offence.weaponSet : 1;
  const mw = c.offence ? c.offence.weapon : null;
  const mainBase = mw ? i.bases.find((x) => x.name === mw.base) : undefined;
  if (base.itemClass === 'Quiver' && mainBase?.itemClass !== 'Bow') return no('not-supported', 'Your main weapon is not a bow, so this quiver would not be worn. Import a bow build to compare its life and resistance lines and its added damage to attacks.');
  if (off && base.itemClass !== 'Quiver' && mainBase && mainBase.tags.includes('twohand')) return no('not-supported', `Your weapon in weapon set ${set} takes both hands, so a ${base.itemClass.toLowerCase()} cannot go in the off hand with it.`);
  const bowBase = base.itemClass === 'Quiver' && mw ? weaponBaseOf(i.bases, mw.base) : null;
  const bow = bowBase && mw ? weaponStats({ quality: mw.quality, lines: mw.lines }, bowBase, pack) : null;
  const blockCap = findRule(pack, 'block.cap')?.params.maxPct;
  const offCtx = { base, bases: i.bases, item, blockNow: fin(def.EffectiveBlockChance) ? def.EffectiveBlockChance : 0, blockCap: fin(blockCap) ? blockCap : 50, bow, bowName: mw ? mw.name : '' };
  const name = item.name || base.name;
  const worn = c.gear.filter((g) => (base.itemClass === 'Ring' ? /^Ring \d+$/.test(g.slot) : base.itemClass === 'Jewel' ? g.slot === 'Jewel socket' : off ? g.slot === offSlot(set) : g.slot === base.itemClass));
  const nextLines: GearLine[] = [...item.grantedSkills.map((g): GearLine => ({ text: `Grants Skill: ${g}`, kind: 'implicit' })), ...item.mods.flatMap((m) => m.text.split(' / ').map((t) => ({ text: t, kind: m.kind })))];
  const b = sumLines(nextLines.map((l) => l.text)).sums;
  const input = defaultInput(c, pack);
  const run = (d: Record<string, number>, mods: ModLine[] | undefined): DefenceView | null => {
    const r = buildDefenceView({ level: c.level, defence: d, config: c.config, defenceMods: mods }, pack, input);
    return r.ok ? r.view : null;
  };
  const before = run(def, c.defenceMods);
  const options: DefOption[] = [];
  for (const w of base.itemClass === 'Jewel' ? [...worn, null] : worn.length ? worn : [null]) {
    const slot = w ? w.slot : base.itemClass === 'Ring' ? 'Ring 1' : base.itemClass === 'Jewel' ? 'Jewel socket' : off ? offSlot(set) : base.itemClass;
    const a = sumLines((w ? w.lines : []).map((l) => l.text)).sums;
    const d = Object.fromEntries((Object.keys(a) as (keyof ItemSums)[]).map((k) => [k, b[k] - a[k]])) as unknown as ItemSums;
    const mods = c.defenceMods && [...c.defenceMods.filter((m) => !(w && m.slot === slot && m.item === w.name)), ...nextLines.filter((l) => isDefenceModLine(l.text)).map((l) => ({ slot, item: name, line: l.text }))];
    const f = baseFold(w, item, a, b, d);
    const after = run(withBase(applied(def, f.d, capDefault), f), mods);
    if (!before || !after) return no('no-defence', 'The defence engine could not work out your numbers with this item. Import the Path of Building 2 code again.');
    const stats = sumChanges(a, b);
    const changed = f.moved || stats.some((s) => ['life', 'mana', 'energyShield', 'fire', 'cold', 'lightning', 'chaos', 'maxFire', 'maxCold', 'maxLightning', 'maxChaos'].includes(s.key)) || JSON.stringify(c.defenceMods) !== JSON.stringify(mods);
    const hit = (v: DefenceView, t: DmgType): number => v.maxHits.find((h) => h.type === t)!.hit;
    const maxHits = DAMAGE_TYPES.map((t) => ({ type: t, now: hit(before, t), next: hit(after, t), change: pct(hit(before, t), hit(after, t)), weakestNow: before.weakest === t, weakestNext: after.weakest === t }));
    const pools: DefOption['pools'] = { life: [before.pools.life, after.pools.life], energyShield: [before.pools.energyShield, after.pools.energyShield], mana: [before.pools.mana, after.pools.mana] };
    const prop = (label: string): number | null => {
      const v = Number(item.properties.find((x) => x.name === label)?.value.replace(/\(.*$/, '').replace(/,/g, '').trim());
      return Number.isFinite(v) ? v : null;
    };
    options.push({
      ...(base.itemClass === 'Jewel' ? { jewel: { label: jewelLabel(w ? worn.indexOf(w) + 1 : null, w ? w.name : '') } } : {}), ...(off ? { offhand: offhandView({ ...offCtx, worn: w, slot }) } : {}), slot, worn: w && { name: w.name, base: w.base, rarity: w.rarity }, changed, maxHits, pools, stats, lines: labelLines(offNotes(off, diffLines(w ? w.lines : [], nextLines), !!bow), base.itemClass), verdict: verdict(maxHits, changed, pools), confidence: after.confidence,
      resists: RES_TYPES.map((t, n) => ({ type: t, now: before.resists[n].shown, next: after.resists[n].shown, overNow: before.resists[n].over, overNext: after.resists[n].over, max: after.resists[n].max })),
      bases: PROPS.map(([label, game, f]) => ({ label, now: w && fin(w[f]) ? w[f] : null, next: prop(game) })).filter((r) => r.now !== null || r.next !== null),
    });
  }
  // D4: Stun Threshold lines show the Stun Threshold and Ailment Threshold before and after the swap.
  const thresholdLineOf = (text: string): [number, number, number, number] | null => {
    let line = '';
    let skip = false;
    for (const ch of text) {
      if (ch === '(') skip = true;
      else if (ch === ')') skip = false;
      else if (!skip) line += ch;
    }
    line = line.split(' ').filter((x) => x.length > 0).join(' ').toLowerCase();
    let i = 0;
    if (line[0] === '+' || line[0] === '-') i = 1;
    let j = i;
    while (j < line.length && ((line[j] >= '0' && line[j] <= '9') || line[j] === '.')) j++;
    if (j === i) return null;
    const n = Number(line.slice(0, j));
    const rest = line.slice(j).trim();
    if (rest === 'to stun threshold') return [n, 0, 0, 0];
    if (rest === 'to stun and ailment threshold') return [n, 0, n, 0];
    if (rest === 'to ailment threshold' || rest === 'to elemental ailment threshold') return [0, 0, n, 0];
    const pct = (word: string): number | null => (rest === '% increased ' + word ? n : rest === '% reduced ' + word ? -n : null);
    let v = pct('stun threshold');
    if (v !== null) return [0, v, 0, 0];
    v = pct('stun and ailment threshold');
    if (v !== null) return [0, v, 0, v];
    v = pct('ailment threshold') ?? pct('elemental ailment threshold');
    if (v !== null) return [0, 0, 0, v];
    return null;
  };
  const thMods = (items: { slot: string; lines: { text: string }[] }[]) => {
    const m = { sf: 0, si: 0, af: 0, ai: 0 };
    for (const g of items) {
      if (/^(Flask|Charm)/i.test(g.slot)) continue;
      for (const l of g.lines) {
        const t = thresholdLineOf(l.text);
        if (!t) continue;
        m.sf += t[0]; m.si += t[1]; m.af += t[2]; m.ai += t[3];
      }
    }
    return m;
  };
  const thRule = (id: string, key: string): number | null => {
    const v = pack.rules.find((x) => x.id === id)?.params[key];
    return typeof v === 'number' ? v : null;
  };
  const stunF = thRule('thresh.player_ailment', 'stunLifeFactor');
  const ailF = thRule('thresh.player_ailment', 'lifeFactor');
  if (stunF !== null && ailF !== null) {
    for (const o of options) {
      const w = c.gear.find((g) => g.slot === o.slot && g.name === o.worn?.name) ?? null;
      const before = thMods(c.gear);
      const after = { ...before };
      if (w) { const x = thMods([w]); after.sf -= x.sf; after.si -= x.si; after.af -= x.af; after.ai -= x.ai; }
      const add = thMods([{ slot: 'x', lines: nextLines }]);
      after.sf += add.sf; after.si += add.si; after.af += add.af; after.ai += add.ai;
      const st = (life: number, m: typeof before): [number, number] => [Math.max(0, (life * stunF + m.sf) * (1 + m.si / 100)), Math.max(0, (life * ailF + m.af) * (1 + m.ai / 100))];
      const a = st(o.pools.life[0], before);
      const b = st(o.pools.life[1], after);
      const note = 'Stun Threshold ' + Math.round(a[0]) + ' to ' + Math.round(b[0]) + ', Ailment Threshold ' + Math.round(a[1]) + ' to ' + Math.round(b[1]);
      o.lines = o.lines.map((l) => (thresholdLineOf(l.line) ? { ...l, note } : l));
    }
  }
  for (const o of options) o.verdict = flatText(o.offhand ? offhandGuard(baseGuard(o.verdict, o.bases), o.offhand) : baseGuard(o.verdict, o.bases));
  const rank = { better: 3, mixed: 2, worse: 1, unknown: 0 };
  const score = (o: DefOption): number => o.maxHits.reduce((s, h) => s + (h.change ?? 0), 0);
  const pick = options.reduce((best, o, n) => (rank[o.verdict.tone] - rank[options[best].verdict.tone] || score(o) - score(options[best])) > 0 ? n : best, 0);
  return { kind: 'ok', reason: null, item: { name, base: base.name, itemClass: base.itemClass }, options, pick, verdict: options[pick].verdict, notCounted: DEF_COUNTED_NOTES };
}

// VS-DEF1: the item's own armour, evasion and energy shield (the numbers on the item, local lines and quality already in them) move your totals as flat changes.
// The percent bonuses of your passive tree are not applied to them. Local lines on armour pieces are in those numbers, so they are not added again.
const LOCAL_CLASSES = ['Body Armour', 'Helmet', 'Gloves', 'Boots', 'Shield', 'Buckler', 'Focus'];
interface BaseFold { d: ItemSums; armour: number; evasion: number; moved: boolean }
export function baseFold(w: GearItem | null, item: ParsedItem, a: ItemSums, b: ItemSums, d: ItemSums): BaseFold {
  const prop = (label: string): number | null => {
    const v = Number(item.properties.find((x) => x.name === label)?.value.replace(/\(.*$/, '').replace(/,/g, '').trim());
    return Number.isFinite(v) ? v : null;
  };
  const worn = (v: number | null | undefined): number | null => (fin(v) ? v : null);
  const diff = (now: number | null, next: number | null): number => (now === null && next === null ? 0 : (next ?? 0) - (now ?? 0));
  const nowEs = worn(w?.energyShield);
  const nextEs = prop('Energy Shield');
  const es = nowEs === null && nextEs === null ? d.energyShield : (nextEs ?? b.energyShield) - (nowEs ?? a.energyShield);
  // A worn armour piece with none of the three numbers is not read, so its armour is unknown, not zero: nothing is folded then.
  const known = !w || [w.armour, w.evasion, w.energyShield].some((v) => fin(v));
  const armour = known ? diff(worn(w?.armour), prop('Armour')) : 0;
  const evasion = known ? diff(worn(w?.evasion), prop('Evasion Rating')) : 0;
  if (!known) return { d, armour, evasion, moved: false };
  return { d: { ...d, energyShield: es }, armour, evasion, moved: armour !== 0 || evasion !== 0 || es !== d.energyShield };
}
export const withBase = (out: Record<string, number>, f: BaseFold): Record<string, number> => ({ ...out, Armour: Math.max(0, (out.Armour ?? 0) + f.armour), Evasion: Math.max(0, (out.Evasion ?? 0) + f.evasion) });
const ARMOUR_WORD = '(?:Armour|Evasion(?: Rating)?|Energy Shield)';
const LOCAL_LINE = [new RegExp('^[+-]?\\d+(?:\\.\\d+)? to (?:Armour|Evasion Rating|maximum Energy Shield)$', 'i'), new RegExp('^\\d+(?:\\.\\d+)?% (?:increased|reduced) ' + ARMOUR_WORD + '(?:(?:,| and) ' + ARMOUR_WORD + ')*$', 'i')];
const UTILITY_LINE = [/Rarity of Items found$/i, /Light Radius$/i, /Attribute Requirements$/i, /\bGold\b/i];
export const LOCAL_NOTE = 'in item total above';
export const UTILITY_NOTE = 'utility';
// Local armour, evasion and energy shield lines on armour pieces are in the item's numbers; known loot and comfort lines are not defence.
function labelLines(lines: DefLine[], itemClass: string): DefLine[] {
  return lines.map((l) => {
    if (LOCAL_CLASSES.includes(itemClass) && LOCAL_LINE.some((re) => re.test(l.line))) return { ...l, note: LOCAL_NOTE };
    return l.note === 'not worked out' && UTILITY_LINE.some((re) => re.test(l.line)) ? { ...l, note: UTILITY_NOTE } : l;
  });
}
const flatText = (v: VsVerdict): VsVerdict => ({ ...v, text: v.text.replace(': not in the numbers above.', ": added as a flat change, without the percent bonuses of your passive tree.") });
export const DEF_COUNTED_NOTES = [
  'Your passive tree and skill supports', 'The rest of your gear and the enemy', "Percent bonuses from your passive tree on life, mana, energy shield, armour and evasion (the item's own armour, evasion and energy shield, and flat lines, are added as they read)",
  'Ward of the item (shown only)', 'Flat armour and evasion lines on belts, rings and amulets, movement speed, attributes (shown only); stun threshold lines (worked out)', 'Bonded runes (they need the matching second item)',
];
