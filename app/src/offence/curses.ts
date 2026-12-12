// DX3b: curses as debuffs on the enemy, read from the build's socket groups. A gem counts as a curse only when its own data says so,
// and its effect comes from its own stats through the gem rules, never from its name. No screen yet (DX4).
import type { ActiveEntry, GemEntry } from '../gemDataLib';
import { classifyStat } from '../gemRulesLib';
import type { GemRule } from '../gemRulesLib';
import { curseApplies, damageTaken } from './enemy';
import type { Element, Enemy } from './enemy';
import type { GemSet } from './gemLoader';
import type { Offence } from './skills';
import { valueAt } from './supportMaths';
import type { HitType } from './supportMaths';
import type { UseResult } from './useModel';

export type Res = Partial<Record<Element, number>>;
// res: resistance change; armour: armour taken off; cap: highest enemy level it works on (0 = any); more: Blasphemy's curse effect.
export interface Curse { name: string; level: number; res: Res; armour: number; cap: number; seconds: number; more: number; notCounted: string[] }
export interface Found { curses: Curse[]; later: string[] }
export interface Vs { perHit: number; byType: Partial<Record<HitType, number>>; perSecond: { one: number; pack: number }; used: string[]; skipped: string[] }

const isCurse = (sk: ActiveEntry, gem?: GemEntry): boolean => sk.types.includes('AppliesCurse') || !!gem?.tags.includes('curse');

// The gem and its skill for a socketed gem: by gem id, then by name.
export function findSkill(set: GemSet, id: string | null | undefined, name: string): { gem: GemEntry; sk: ActiveEntry } | null {
  const gem = set.gems?.gems.find((x) => !!id && x.id === id) ?? set.gems?.gems.find((x) => x.name === name && !x.support);
  const sk = set.skills?.skills.find((s) => s.effect === gem?.effect);
  return gem && sk ? { gem, sk } : null;
}
// One curse at a gem level. more: the multiplier of its effect (1, or Blasphemy's).
export function curseOf(sk: ActiveEntry, level: number, rules: GemRule[], more = 1): Curse {
  const c: Curse = { name: sk.name, level, res: {}, armour: 0, cap: 0, seconds: 0, more, notCounted: [] };
  for (const st of sk.sets[0]?.stats ?? []) {
    const r = classifyStat(rules, st.stat);
    const v = valueAt(st.values, level);
    if (st.stat === 'base_skill_effect_duration') c.seconds = v / 1000;
    if (!r) c.notCounted.push(st.stat);
    else if (r.effect === 'curseArmour') c.armour += v * more;
    else if (r.effect === 'curseCap') c.cap = v;
    else if (r.effect === 'curseRes') for (const t of String(r.params?.types).split(',')) c.res[t as Element] = (c.res[t as Element] ?? 0) + v * more;
  }
  return c;
}
// Blasphemy's curse effect for its socketed curses: the rule on the stats of the support part of the leading gem.
function blasphemy(set: GemSet, gem: GemEntry, level: number): number {
  let more = 1;
  for (const p of set.gems?.partSupports ?? []) {
    if (!gem.parts?.includes(p.effect)) continue;
    for (const st of p.stats) if (classifyStat(set.rules, st.stat)?.effect === 'curseMore') more *= 1 + valueAt(st.values, level) / 100;
  }
  return more;
}
// The curses of every switched-on group in the weapon set of the main skill: the first gem and the extras of each group.
// Blasphemy makes its socketed curses weaker, and it is the gem that holds them, so its multiplier goes to the extras only.
export function cursesFor(o: Offence, set: GemSet): Found {
  const out: Found = { curses: [], later: [] };
  for (const g of o.groups) {
    if (!g.enabled || !(o.weaponSet === 1 ? g.set1 : g.set2)) continue;
    const lead = findSkill(set, g.gemId, g.name);
    const more = lead ? blasphemy(set, lead.gem, g.level) : 1;
    const list = [{ name: g.name, level: g.level, gemId: g.gemId, first: true }, ...(g.extras ?? []).map((x) => ({ ...x, first: false }))];
    for (const x of list) {
      const f = x.first ? lead : findSkill(set, x.gemId, x.name);
      if (!f || out.curses.some((c) => c.name === f.sk.name)) continue;
      if (f.sk.types.includes('Mark')) out.later.push(`${f.sk.name} is not worked out yet`);
      else if (isCurse(f.sk, f.gem)) out.curses.push(curseOf(f.sk, x.level, set.rules, x.first ? 1 : more));
    }
  }
  return out;
}

// The damage the enemy takes: each type of the hit goes through the curses that work on this enemy. Physical goes through
// its armour (less what Vulnerability takes off) when the armour is known and armourK is the armour rule's number.
export function againstEnemy(r: UseResult, e: Enemy, curses: Curse[], armourK = 0, pen: Res = {}): Vs {
  const on = curses.filter((c) => curseApplies(e, c.cap));
  const v: Vs = { perHit: 0, byType: {}, perSecond: { one: 0, pack: 0 }, used: on.map((c) => c.name), skipped: curses.filter((c) => !on.includes(c)).map((c) => c.name) };
  const cut = on.reduce((n, c) => n + c.armour, 0) * e.curseEffect;
  for (const [t, hit] of Object.entries(r.hitByType) as [HitType, number][]) {
    let taken = 1 + e.takenMore / 100;
    if (t !== 'physical') {
      const res = on.reduce((n, c) => n + (c.res[t] ?? 0), 0);
      taken = damageTaken(e, t, res, (pen[t] ?? 0) + (r.pen?.[t] ?? 0)); // HIT4: penetration from supports
    } else if (e.broken) {
      taken *= 1 + e.broken / 100; // FBA10: fully broken armour, the enemy takes more physical and its armour no longer cuts the hit
    } else if (armourK > 0 && e.armour !== null) {
      const a = Math.max(0, e.armour - cut);
      taken *= 1 - a / (a + armourK * hit);
    }
    v.byType[t] = hit * taken;
    v.perHit += hit * taken;
  }
  v.perSecond = { one: v.perHit * r.hitsPerUse.one * r.usesPerSecond, pack: v.perHit * r.hitsPerUse.pack * r.usesPerSecond };
  return v;
}
