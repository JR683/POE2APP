// REC1a: the Recommendations engine (no screen yet). Reuses the defence view, item line sums, gem library fit check and support marks.
import { buildDefenceView, defaultInput } from './defence/view';
import type { CharacterLike } from './defence/view';
import type { MechanicsPack } from './defence/types';
import type { GearItem } from './gear';
import { sumLines } from './itemStats';
import { COLOUR_WORD, colourOf, supportsFor, tagWord } from './offence/gemLibrary';
import type { GemSet } from './offence/gemLoader';
import { supportLine } from './offence/planSkillsView';
import type { SupMark } from './offence/planSkillsView';
import type { Offence } from './offence/skills';
import type { Advice, Candidate } from './tree/nodeAdvisor';
import { defaultSkill } from './recommendationsFallback';

export type Priority = 'high' | 'medium' | 'low';
const RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
const byPriority = <T extends { priority: Priority }>(a: T, b: T): number => RANK[a.priority] - RANK[b.priority];

// Rule-of-thumb limits (a guide, not a game rule).
const POOL_PER_LEVEL = { high: 25, medium: 35 };
const MITIGATION_LOW_PCT = 15;
const WEAK_HIT_RATIO = 0.9;
const LOW_HIT_RATIO = { high: 0.5, medium: 0.75 };
const GEAR_SLOT = /^(Helmet|Body Armour|Gloves|Boots|Amulet|Ring( [0-9])?|Belt)$/i;
// H7: the main weapon set, flasks and charms, and socketed jewels are judged too; the lines that make a weapon or off-hand useful.
const WEAPON_SLOT = /^Weapon [12]$/i;
const FLASK_SLOT = /^(Flask|Charm) [0-9]+$/i;
const JEWEL_SLOT = /^Jewel socket$/i;
const WEAPON_LINE = /Damage|Level|Speed|Critical|Accuracy|Spirit/i;
const OFFHAND_LINE = /Life|Energy Shield|Resistance|Block|Armour|Evasion|Mana/i;
const isUnique = (g: GearItem): boolean => /^unique$/i.test(g.rarity);

export interface Gap { id: string; title: string; why: string; priority: Priority }
export interface RecCharacter extends CharacterLike { mainSkill?: string; gear?: GearItem[]; offence?: Offence }
export interface DefenceGaps { gaps: Gap[]; note: string }

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const gapPriority = (gap: number): Priority => (gap >= 10 ? 'high' : gap >= 5 ? 'medium' : 'low');

// Uncapped resistances, the weakest max hit, a small pool, no mitigation.
export function defenceGaps(character: CharacterLike, pack: MechanicsPack): DefenceGaps {
  const r = buildDefenceView(character, pack, defaultInput(character, pack));
  if (!r.ok) return { gaps: [], note: r.reason };
  const v = r.view;
  const gaps: Gap[] = [];
  for (const row of v.resists) {
    const gap = row.max - row.shown;
    if (gap <= 0) continue;
    const name = cap(row.type);
    if (row.type === 'chaos') {
      const p: Priority = row.shown < 0 ? 'high' : gap >= 30 ? 'medium' : 'low';
      gaps.push({ id: 'res-chaos', title: 'Chaos resistance ' + row.shown + '% (cap ' + row.max + '%)', why: row.shown < 0 ? 'Negative Chaos resistance makes Chaos hits and poison hurt extra.' : 'Chaos resistance is often left low, so Chaos hits and poison are a soft spot to patch on gear.', priority: p });
    } else {
      gaps.push({ id: 'res-' + row.type, title: name + ' resistance ' + row.shown + '% (cap ' + row.max + '%)', why: gap + '% short of the cap: every ' + row.type + ' hit and ailment is bigger. The cheapest defence to fix on gear.', priority: gapPriority(gap) });
    }
  }
  const hits = v.maxHits.filter((m) => m.hit > 0);
  const best = hits.reduce((a, m) => Math.max(a, m.hit), 0);
  const weak = hits.find((m) => m.type === v.weakest);
  if (weak && best > 0 && weak.hit / best < WEAK_HIT_RATIO) {
    const ratio = weak.hit / best;
    gaps.push({ id: 'weakest-hit', title: 'Weakest max hit: ' + cap(weak.type) + ' (' + Math.round(weak.hit) + ')', why: 'The biggest ' + weak.type + ' hit you survive is ' + Math.round(ratio * 100) + '% of your best type. Fix this type first.', priority: ratio < LOW_HIT_RATIO.high ? 'high' : ratio < LOW_HIT_RATIO.medium ? 'medium' : 'low' });
  }
  const per = v.pools.total / Math.max(1, character.level);
  if (per < POOL_PER_LEVEL.medium) {
    gaps.push({ id: 'pool', title: 'Life + Energy Shield pool ' + Math.round(v.pools.total) + ' (' + Math.round(per) + ' per level)', why: 'Rule of thumb: ' + POOL_PER_LEVEL.medium + '+ per level for Life plus Energy Shield plus Ward. Below it, big hits kill first.', priority: per < POOL_PER_LEVEL.high ? 'high' : 'medium' });
  }
  if (v.armour.reductionPct < MITIGATION_LOW_PCT && v.avoid.evadePct < MITIGATION_LOW_PCT) {
    gaps.push({ id: 'mitigation', title: 'Little Armour or Evasion', why: 'Armour cuts about ' + Math.round(v.armour.reductionPct) + '% and Evasion avoids about ' + Math.round(v.avoid.evadePct) + '% of a typical hit. Raise one.', priority: 'medium' });
  }
  return { gaps: gaps.sort(byPriority), note: '' };
}

export interface GearRec { slot: string; item: string; score: number; reasons: string[]; priority: Priority }

// Worn armour, jewellery and belt, weakest first. H7: also the main weapons (Weapon 1 and 2), flasks, charms and socketed jewels, each
// judged by what that slot is for. Uniques are never judged like rares: a unique is worn for its own effect, which the app cannot weigh
// yet, so they are left out here and listed by uniquesKept.
export function weakestGear(gear: GearItem[] | undefined): GearRec[] {
  const out: GearRec[] = [];
  const push = (g: GearItem, score: number, reasons: string[]): void => {
    if (score > 0) out.push({ slot: g.slot, item: g.name || g.base, score, reasons, priority: score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low' });
  };
  for (const g of gear ?? []) {
    if (isUnique(g)) continue;
    const texts = g.lines.map((l) => l.text);
    const normal = /^normal$/i.test(g.rarity);
    if (WEAPON_SLOT.test(g.slot)) {
      const off = g.slot.endsWith('2');
      const useful = texts.filter((t) => WEAPON_LINE.test(t) || (off && OFFHAND_LINE.test(t)));
      const reasons: string[] = [];
      let score = 0;
      if (!useful.length) { score += 2; reasons.push(off ? 'no damage, defence or resistance lines' : 'no damage, speed or skill level lines'); }
      if (normal) { score += 1; reasons.push('a normal (white) item'); }
      push(g, score, reasons);
      continue;
    }
    if (FLASK_SLOT.test(g.slot)) {
      push(g, normal ? 1 : 0, ['a normal ' + (g.slot.startsWith('Charm') ? 'charm' : 'flask') + ' with no extra effect']);
      continue;
    }
    if (JEWEL_SLOT.test(g.slot)) {
      push(g, texts.length < 2 ? 1 : 0, ['only ' + texts.length + ' line(s)']);
      continue;
    }
    if (!GEAR_SLOT.test(g.slot)) continue;
    const { sums, counted } = sumLines(texts);
    const res = sums.fire + sums.cold + sums.lightning + sums.chaos;
    const reasons: string[] = [];
    let score = 0;
    if (sums.life <= 0 && sums.energyShield <= 0 && (g.energyShield ?? 0) <= 0) { score += 3; reasons.push('no Life or Energy Shield'); }
    if (res <= 0) { score += 2; reasons.push('no resistances'); }
    if (/^(rare|magic)$/i.test(g.rarity) && counted.length < 2) { score += 1; reasons.push('only ' + counted.length + ' useful line(s) (Life, resistances, attributes, movement)'); }
    push(g, score, reasons);
  }
  return out.sort((a, b) => b.score - a.score);
}

// H7: the worn uniques in the judged slots. They are not scored, so the page names them and says why.
export function uniquesKept(gear: GearItem[] | undefined): { slot: string; item: string }[] {
  const judged = (s: string): boolean => GEAR_SLOT.test(s) || WEAPON_SLOT.test(s) || FLASK_SLOT.test(s) || JEWEL_SLOT.test(s);
  return (gear ?? []).filter((g) => isUnique(g) && judged(g.slot)).map((g) => ({ slot: g.slot, item: g.name || g.base }));
}

export type StatGroup = 'weapon' | 'jewellery' | 'armour';
export interface StatRec { group: StatGroup; stat: string; why: string; priority: Priority }
export interface GearStats { found: boolean; skill: string; tags: string[]; stats: StatRec[] }
type Rule = [string[], StatGroup, string, string, Priority];

const ELEMENTS = ['physical', 'fire', 'cold', 'lightning', 'chaos'];
const RULES: Rule[] = [
  [['spell'], 'weapon', '+# to Level of all Spell Skills', 'Spell skill: every spell gem gains a level.', 'high'],
  [['spell'], 'weapon', '% increased Spell Damage', 'Spell skill.', 'high'],
  [['spell'], 'weapon', '% increased Cast Speed', 'Spell skill: faster casts.', 'medium'],
  [['attack'], 'weapon', '% increased Attack Speed', 'Attack skill: faster attacks.', 'medium'],
  [['attack'], 'weapon', 'High base weapon damage', 'Attack damage starts from the weapon.', 'high'],
  [['attack'], 'jewellery', '+# to Accuracy Rating', 'Attack skill: avoid misses.', 'low'],
  [['melee'], 'weapon', '% increased Melee Damage', 'Melee tag on the skill.', 'medium'],
  [['projectile'], 'jewellery', '% increased Projectile Damage', 'Projectile tag on the skill.', 'medium'],
  [['projectile'], 'jewellery', '% increased Projectile Speed', 'Projectile tag.', 'low'],
  [['area'], 'jewellery', '% increased Area of Effect', 'Area tag: hits more enemies.', 'medium'],
  [['minion'], 'jewellery', '+# to Spirit', 'Minion skill: Spirit keeps minions out.', 'high'],
  [['minion'], 'weapon', '+# to Level of all Minion Skills', 'Minion skill: stronger minions.', 'high'],
  [['minion'], 'jewellery', 'Minions deal % increased Damage', 'Minion skill: the minions deal your damage.', 'high'],
  [['duration', 'damageovertime'], 'jewellery', '% increased Skill Effect Duration', 'Duration or damage over time.', 'low'],
  [['damageovertime'], 'weapon', '% increased Damage over Time', 'The skill deals damage over time.', 'medium'],
  [['critical'], 'weapon', '% increased Critical Hit Chance', 'Critical tag: the skill can crit.', 'medium'],
  [['critical'], 'jewellery', '% increased Critical Damage Bonus', 'Critical tag: crits hit harder.', 'medium'],
];
for (const t of ['channel', 'totem', 'trap', 'mine']) RULES.push([[t], 'jewellery', 'Mods that name ' + cap(t) + (t === 'channel' ? 'ling skills' : 's'), cap(t) + ' tag on the skill.', 'low']);
for (const e of ELEMENTS) {
  RULES.push([[e], 'weapon', '% increased ' + cap(e) + ' Damage', 'The skill deals ' + e + ' damage.', 'high']);
  RULES.push([[e], 'weapon', 'Adds # to # ' + cap(e) + ' Damage', 'Flat ' + e + ' damage added to the skill.', 'medium']);
}
const AILMENT: Record<string, string> = { fire: 'Ignite', cold: 'Freeze and Chill', lightning: 'Shock', physical: 'Bleed' };
for (const e of Object.keys(AILMENT)) RULES.push([[e], 'jewellery', 'Mods for ' + AILMENT[e] + ' chance and effect', 'Only if you build around ' + AILMENT[e] + '.', 'low']);

// The skill's types plus its gem tags, lowercase.
function tagsOf(set: GemSet | null | undefined, name: string) {
  const sk = set?.skills?.skills.find((x) => x.name === name);
  if (!sk) return null;
  const gem = set?.gems?.gems.find((g) => !g.support && g.effect === sk.effect);
  const have = new Set([...sk.types, ...(gem?.tags ?? [])].map((t) => t.toLowerCase()));
  return { sk, gem, have };
}

// Gear stats to look for, from the real tags and damage types of the skill.
export function gearStatsForSkill(set: GemSet | null | undefined, skill: string): GearStats {
  const t = tagsOf(set, skill);
  if (!t) return { found: false, skill, tags: [], stats: [] };
  const stats: StatRec[] = [];
  for (const [any, group, stat, why, priority] of RULES) {
    if (any.some((a) => t.have.has(a))) stats.push({ group, stat, why, priority });
  }
  const weapons = t.gem?.weapons ?? [];
  if (weapons.length > 0) stats.push({ group: 'weapon', stat: 'Weapon: ' + weapons.join(' or '), why: 'The gem needs these weapons.', priority: 'high' });
  const attr = t.gem ? COLOUR_WORD[colourOf(t.gem.req)] : '';
  if (attr) stats.push({ group: 'armour', stat: '+# to ' + attr, why: 'The gem needs ' + attr + ' to use and level.', priority: 'low' });
  const tags = [...t.have].filter((x) => x !== 'grants_active_skill' && x !== 'strength' && x !== 'dexterity' && x !== 'intelligence').map(tagWord);
  return { found: true, skill, tags, stats: stats.sort(byPriority) };
}

export interface SupportRec { name: string; id: string; does: string; mark: SupMark; linked: boolean; priority: Priority }
export interface LinkedIssue { name: string; issue: string }
export interface SupportPicks { found: boolean; skill: string; fitCount: number; picks: SupportRec[]; issues: LinkedIssue[] }
const MARK_SCORE: Record<SupMark, number> = { counted: 3, partly: 2, not: 1, nodmg: 0, nodata: 0 };

// Supports that fit the skill (the gem library check), damage ones first, linked ones marked.
export function supportsForSkill(set: GemSet | null | undefined, skill: string, linked: string[] = [], top = 12): SupportPicks {
  const t = tagsOf(set, skill);
  if (!t) return { found: false, skill, fitCount: 0, picks: [], issues: [] };
  const rows = supportsFor(set, skill);
  const have = new Set(linked);
  const tagOf = (id: string): string[] => (set?.gems?.gems.find((g) => g.id === id)?.tags ?? []).map((x) => x.toLowerCase());
  const scored = rows.filter((r) => r.fits).map((r) => {
    const mark = supportLine(r.name, 1, set ?? null).mark;
    const hit = tagOf(r.id).filter((x) => x !== 'support' && t.have.has(x)).length;
    const priority: Priority = MARK_SCORE[mark] >= 3 && hit > 0 ? 'high' : MARK_SCORE[mark] >= 2 ? 'medium' : 'low';
    return { rec: { name: r.name, id: r.id, does: r.does, mark, linked: have.has(r.name), priority }, score: MARK_SCORE[mark] * 10 + hit };
  });
  scored.sort((a, b) => b.score - a.score || a.rec.name.localeCompare(b.rec.name));
  const issues: LinkedIssue[] = [];
  for (const name of linked) {
    const row = rows.find((r) => r.name === name);
    if (!row) issues.push({ name, issue: 'not in the saved gem data' });
    else if (!row.fits) issues.push({ name, issue: 'does not fit ' + skill + ': ' + row.why });
    else if (supportLine(name, 1, set ?? null).mark === 'nodmg') issues.push({ name, issue: 'adds no damage (a utility support)' });
  }
  return { found: true, skill, fitCount: scored.length, picks: scored.slice(0, top).map((s) => s.rec), issues };
}

export interface SkillOption { name: string; source: 'build' | 'gem'; main: boolean; linked: string[]; sub: string }

// The character's skills first, then every active gem.
export function skillOptions(character: RecCharacter, set: GemSet | null | undefined): SkillOption[] {
  const out: SkillOption[] = [];
  const seen = new Set<string>();
  const mainName = character.mainSkill || character.offence?.groups[character.offence.main - 1]?.name;
  for (const g of character.offence?.groups ?? []) {
    if (!g.enabled || !g.name || seen.has(g.name)) continue;
    seen.add(g.name);
    out.push({ name: g.name, source: 'build', main: g.name === mainName, linked: g.supports, sub: 'in your build' });
  }
  const gems = (set?.gems?.gems ?? []).filter((g) => !g.support && !seen.has(g.name) && set?.skills?.skills.some((s) => s.effect === g.effect));
  for (const g of gems.sort((a, b) => a.name.localeCompare(b.name))) {
    seen.add(g.name);
    out.push({ name: g.name, source: 'gem', main: false, linked: [], sub: g.tags.filter((x) => x !== 'grants_active_skill').map(tagWord).join(', ') });
  }
  return out;
}

// Search the picker list by name or tag.
export function searchSkills(options: SkillOption[], query: string, limit = 20): SkillOption[] {
  const q = query.trim().toLowerCase();
  return options.filter((o) => !q || o.name.toLowerCase().includes(q) || o.sub.toLowerCase().includes(q)).slice(0, limit);
}

export interface RecInput { character: RecCharacter; pack: MechanicsPack; set: GemSet | null; skill?: string; linked?: string[]; advice?: Advice | null }
export interface Recommendations {
  defence: DefenceGaps; gear: GearRec[]; skills: SkillOption[]; skill: string | null;
  gearStats: GearStats | null; supports: SupportPicks | null; passives: { status: Advice['status']; top: Candidate[] } | null;
}

// Everything the tab shows; pass another skill to switch the stats and supports.
export function buildRecommendations(i: RecInput): Recommendations {
  const skills = skillOptions(i.character, i.set);
  const skill = i.skill ?? defaultSkill(i.character, i.set, skills).skill;
  const own = skills.find((s) => s.name === skill && s.source === 'build');
  const linked = i.linked ?? own?.linked ?? [];
  return {
    defence: defenceGaps(i.character, i.pack),
    gear: weakestGear(i.character.gear),
    skills, skill,
    gearStats: skill ? gearStatsForSkill(i.set, skill) : null,
    supports: skill ? supportsForSkill(i.set, skill, linked) : null,
    passives: i.advice ? { status: i.advice.status, top: i.advice.candidates.slice(0, 5) } : null,
  };
}
