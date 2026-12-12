// REC1c: the default skill of the Recommendations tab. Uses the main skill or an imported skill only when it is a real active skill,
// otherwise matches the equipped weapon (a sword hero never lands on a caster spell).
import type { GearItem } from './gear';
import type { GemSet } from './offence/gemLoader';
import type { RecCharacter, SkillOption } from './recommendations';

export type SkillSource = 'main' | 'build' | 'weapon' | 'first' | 'none';
export interface DefaultSkill { skill: string | null; source: SkillSource; note: string | null; yourSkills: string[] }
export interface WeaponKind { kind: string; label: string; group: string; words: string[]; weapons: string[]; basic: string; gemType: string }

export const WEAPON_KINDS: WeaponKind[] = [
  { kind: 'Sword', label: 'Sword / Melee Attack', group: 'Melee', words: ['sword'], weapons: ['One Hand Sword', 'Two Hand Sword'], basic: 'Sword Slash', gemType: 'Attack' },
  { kind: 'Axe', label: 'Axe / Melee Attack', group: 'Melee', words: ['axe'], weapons: ['One Hand Axe', 'Two Hand Axe'], basic: '', gemType: 'Attack' },
  { kind: 'Mace', label: 'Mace / Melee Attack', group: 'Melee', words: ['mace', 'hammer', 'club'], weapons: ['One Hand Mace', 'Two Hand Mace'], basic: 'Mace Strike', gemType: 'Attack' },
  { kind: 'Quarterstaff', label: 'Quarterstaff / Melee Attack', group: 'Melee', words: ['quarterstaff'], weapons: ['Quarterstaff'], basic: 'Quarterstaff Strike', gemType: 'Attack' },
  { kind: 'Spear', label: 'Spear / Melee Attack', group: 'Melee', words: ['spear'], weapons: ['Spear'], basic: 'Spear Stab', gemType: 'Attack' },
  { kind: 'Flail', label: 'Flail / Melee Attack', group: 'Melee', words: ['flail'], weapons: ['Flail'], basic: '', gemType: 'Attack' },
  { kind: 'Claw', label: 'Claw / Melee Attack', group: 'Melee', words: ['claw'], weapons: ['Claw'], basic: '', gemType: 'Attack' },
  { kind: 'Dagger', label: 'Dagger / Melee Attack', group: 'Melee', words: ['dagger', 'shank'], weapons: ['Dagger'], basic: 'Dagger Stab', gemType: 'Attack' },
  { kind: 'Bow', label: 'Bow Attack', group: 'Bow / Crossbow', words: ['bow'], weapons: ['Bow'], basic: 'Bow Shot', gemType: 'Attack' },
  { kind: 'Crossbow', label: 'Crossbow Attack', group: 'Bow / Crossbow', words: ['crossbow'], weapons: ['Crossbow'], basic: 'Crossbow Shot', gemType: 'Attack' },
  { kind: 'Wand', label: 'Wand / Spell', group: 'Spell', words: ['wand'], weapons: [], basic: 'Fireball', gemType: 'Spell' },
  { kind: 'Staff', label: 'Staff / Spell', group: 'Spell', words: ['staff'], weapons: [], basic: 'Fireball', gemType: 'Spell' },
  { kind: 'Sceptre', label: 'Sceptre / Minion', group: 'Minion', words: ['sceptre'], weapons: [], basic: 'Skeletal Warrior', gemType: 'Minion' },
];

const activeGems = (set: GemSet | null | undefined) => (set?.gems?.gems ?? []).filter((g) => !g.support && set?.skills?.skills.some((s) => s.effect === g.effect));

// True when the name is an active skill gem that the gem data knows.
export function isActiveSkill(set: GemSet | null | undefined, name: string | null | undefined): boolean {
  return !!name && activeGems(set).some((g) => g.name === name);
}

function kindOfText(text: string): WeaponKind | null {
  const t = text.toLowerCase();
  if (t.includes('crossbow')) return WEAPON_KINDS.find((k) => k.kind === 'Crossbow') ?? null;
  if (t.includes('quarterstaff')) return WEAPON_KINDS.find((k) => k.kind === 'Quarterstaff') ?? null;
  for (const k of WEAPON_KINDS) if (k.words.some((w) => t.includes(w))) return k;
  return null;
}

// The weapon kind of the active weapon set: Weapon 1, else Weapon 2 (or the Swap slots for set 2). Shields and foci give nothing.
export function weaponKind(character: RecCharacter): { kind: WeaponKind; item: string } | null {
  const gear = character.gear ?? [];
  const swap = character.offence?.weaponSet === 2;
  const slots = swap ? ['Weapon 1 Swap', 'Weapon 2 Swap'] : ['Weapon 1', 'Weapon 2'];
  for (const slot of slots) {
    const it: GearItem | undefined = gear.find((g) => g.slot === slot);
    if (!it) continue;
    const k = kindOfText(it.base) ?? kindOfText(it.name);
    if (k) return { kind: k, item: it.name || it.base };
  }
  return null;
}

// The skill that stands for a weapon kind: its basic attack, else the lowest tier attack that uses that weapon.
export function skillForWeapon(k: WeaponKind, set: GemSet | null | undefined): string | null {
  const gems = activeGems(set);
  if (k.basic && gems.some((g) => g.name === k.basic)) return k.basic;
  const fit = gems.filter((g) => g.gemType === k.gemType && !g.tags.includes('trigger') && !g.tags.includes('buff') && !g.tags.includes('persistent') && (k.weapons.length === 0 || g.weapons.some((w) => k.weapons.includes(w) || w.startsWith('Any'))));
  const exact = fit.filter((g) => g.weapons.some((w) => k.weapons.includes(w)));
  const pool = exact.length ? exact : fit;
  pool.sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  return pool[0]?.name ?? null;
}

// The character's imported active skills that the gem data knows, in build order.
export function yourSkills(character: RecCharacter, set: GemSet | null | undefined): string[] {
  const out: string[] = [];
  for (const g of character.offence?.groups ?? []) {
    if (g.enabled && g.name && !out.includes(g.name) && isActiveSkill(set, g.name)) out.push(g.name);
    for (const e of g.extras ?? []) if (e.name && !out.includes(e.name) && isActiveSkill(set, e.name)) out.push(e.name);
  }
  return out;
}

// Default skill: the main skill if it is a real active skill, else the first imported active skill, else the equipped weapon match.
export function defaultSkill(character: RecCharacter | null, set: GemSet | null | undefined, options: SkillOption[]): DefaultSkill {
  const first = options[0]?.name ?? null;
  if (!character) return { skill: first, source: first ? 'first' : 'none', note: null, yourSkills: [] };
  const mine = yourSkills(character, set);
  const main = character.mainSkill || character.offence?.groups[character.offence.main - 1]?.name || null;
  if (isActiveSkill(set, main)) return { skill: main, source: 'main', note: null, yourSkills: mine };
  if (mine.length) return { skill: mine[0], source: 'build', note: null, yourSkills: mine };
  const had = main ? ' (PoB had ' + main + ')' : '';
  const w = weaponKind(character);
  const pick = w ? skillForWeapon(w.kind, set) : null;
  if (w && pick) {
    return { skill: pick, source: 'weapon', yourSkills: mine, note: 'No active skill imported' + had + '. Showing ' + w.kind.label + ' recommendations, matched from your equipped weapon (' + w.item + '). Pick any skill above to switch.' };
  }
  return { skill: first, source: first ? 'first' : 'none', yourSkills: mine, note: 'No active skill imported' + had + ', and no weapon to match. Pick your skill above.' };
}
