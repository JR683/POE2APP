// VS1: which worn weapon a pasted weapon is compared with (mockups shots/P11-vs-weaponset-desktop.png and P11-vs-dualwield-desktop.png).
// Both weapon sets come from the worn items saved at import; a set with a one-handed weapon in each hand gets a hand picker.
import type { ItemBase } from './gameDataLib';
import type { GearItem } from './gear';
import { SAME_BELOW, compareWeapon } from './itemVsBuild';
import type { VsVerdict, WeaponCompare, WeaponCompareInput } from './itemVsBuild';
import { delta, num } from './itemVsView';
import type { VsTile } from './itemVsView';
import type { Offence, OffenceWeapon } from './offence/skills';

export interface VsSet { set: 1 | 2; main: OffenceWeapon; off: OffenceWeapon | null; mainSkill: boolean }
export interface VsDual { hands: string[]; best: number; pick: number; tiles: VsTile[]; maths: string[] }
export interface WeaponView { sets: VsSet[]; pick: number; set: VsSet | null; worn: OffenceWeapon | null; c: WeaponCompare; dual: VsDual | null; verdict: VsVerdict }

const asWeapon = (g: GearItem): OffenceWeapon => ({ slot: g.slot, name: g.name, base: g.base, rarity: g.rarity, quality: g.quality, lines: g.lines.map((l) => l.text) });
const pct = (a: number, b: number): number | null => (a > 0 ? Math.floor((b / a - 1) * 1000 + 0.5) / 10 : null);
const oneHand = (bases: ItemBase[], name: string | null | undefined): boolean => {
  const rows = bases.filter((b) => b.name === name && !!b.weapon);
  return rows.length > 0 && !rows[0].tags.includes('twohand');
};

// The main skill's set uses the weapons kept with the skills; the other set comes from the worn items (imports from 0.21.22 on).
export function weaponSets(o: Offence | null | undefined, gear: GearItem[] | undefined): VsSet[] {
  if (!o) return [];
  const out: VsSet[] = [];
  for (const s of [1, 2] as const) {
    const sw = s === 2 ? ' Swap' : '';
    const worn = (h: number): OffenceWeapon | null => {
      const g = (gear ?? []).find((x) => x.slot === `Weapon ${h}${sw}`);
      return g ? asWeapon(g) : null;
    };
    const mine = s === o.weaponSet;
    const main = mine ? o.weapon : worn(1);
    if (main) out.push({ set: s, main, off: mine ? o.offhand : worn(2), mainSkill: mine });
  }
  return out;
}

const say = (x: number | null): string => (x === null ? 'an unknown amount' : Math.abs(x) < SAME_BELOW ? 'the same' : `${Math.abs(Math.round(x))}% ${x > 0 ? 'harder' : 'softer'}`);
const FIRST = /This weapon (hits \d+% (harder|softer)|does about the same damage) on paper\./;

// Attacks alternate between the hands, so both hands together are the plain average of the two weapons.
function dualOf(cm: WeaponCompare, cf: WeaponCompare, hand: number | null): { dual: VsDual; c: WeaponCompare; verdict: VsVerdict } | null {
  if (cf.kind !== 'ok' || !cm.now || !cm.next || !cf.now) return null;
  const m = cm.now;
  const f = cf.now;
  const p = cm.next;
  const was = (m.totalDps + f.totalDps) / 2;
  const next = [(p.totalDps + f.totalDps) / 2, (m.totalDps + p.totalDps) / 2];
  const best = next[1] > next[0] ? 1 : 0;
  const pick = hand === 0 || hand === 1 ? hand : best;
  const c = pick === 0 ? cm : cf;
  const gone = pick === 0 ? m : f;
  const kept = pick === 0 ? f : m;
  const ch = next.map((n) => pct(was, n));
  const tile = (label: string, x: number, y: number, d = 0): VsTile => ({ label, value: num(y, d), was: num(x, d), delta: x === y ? null : delta(pct(x, y)), up: y >= x });
  const tiles = [
    tile('Both hands DPS', was, next[pick]),
    tile('This hand', gone.totalDps, p.totalDps),
    tile('Other hand', kept.totalDps, kept.totalDps),
    tile('Attacks a second', (m.attackRate + f.attackRate) / 2, (p.attackRate + kept.attackRate) / 2, 2),
  ];
  const names = ['main', 'off'];
  const sentence = `Your attacks alternate between the two weapons, so the build hits about ${say(ch[pick])} on paper with this weapon in the ${names[pick]} hand (${names[1 - pick]} hand: about ${say(ch[1 - pick])}).`;
  const v = c.verdict;
  const verdict = { ...v, text: FIRST.test(v.text) ? v.text.replace(FIRST, sentence) : `${sentence} ${v.text}` };
  const maths = [
    `Both hands: (main ${num(pick === 0 ? p.totalDps : m.totalDps, 1)} + off ${num(pick === 0 ? f.totalDps : p.totalDps, 1)}) / 2 = ${num(next[pick], 1)} damage a second, against (${num(m.totalDps, 1)} + ${num(f.totalDps, 1)}) / 2 = ${num(was, 1)} now. The rule pack has no dual-wield attack speed rule, so none is added.`,
    'Each hand is worked out on its own, like the weapon card.',
  ];
  return { dual: { hands: names, best, pick, tiles, maths }, c, verdict };
}

// setPick and handPick are the chips the player pressed for this paste (null: the main skill's set and the better hand).
export function weaponView(i: WeaponCompareInput, gear: GearItem[] | undefined, setPick: number | null, handPick: number | null): WeaponView {
  const sets = weaponSets(i.offence, gear);
  const first = Math.max(0, sets.findIndex((s) => s.mainSkill));
  const pick = setPick !== null && sets[setPick] ? setPick : first;
  const found = sets[pick] ?? null;
  if (!found || !i.offence) {
    const c = compareWeapon(i);
    return { sets, pick, set: found, worn: i.offence ? i.offence.weapon : null, c, dual: null, verdict: c.verdict };
  }
  const o: Offence = i.offence;
  const set: VsSet = found;
  const run = (w: OffenceWeapon, other: OffenceWeapon | null): WeaponCompare => compareWeapon({ ...i, offence: { ...o, weaponSet: set.set, weapon: w, offhand: other }, weaponSkill: set.mainSkill ? i.weaponSkill : null, skillData: set.mainSkill ? i.skillData : null });
  const c = run(set.main, set.off);
  const two = set.off && c.kind === 'ok' && oneHand(i.bases, set.main.base) && oneHand(i.bases, set.off.base) && oneHand(i.bases, i.item.baseType);
  const d = two && set.off ? dualOf(c, run(set.off, set.main), handPick) : null;
  if (!d) return { sets, pick, set, worn: set.main, c, dual: null, verdict: c.verdict };
  return { sets, pick, set, worn: d.dual.pick === 1 ? set.off : set.main, c: d.c, dual: d.dual, verdict: d.verdict };
}
