// DX6a: the damage of a summoned minion's basic attack (approved mockup DMGEXT-C, the Minion card), from the minion data (DX1b) and the gem data.
// Gem level gives the minion level (minion level table), the level gives the ally damage (ally damage table), the minion type scales it (Skeletal Warrior: x 0.7)
// and spreads it (+-30%), and its attack time gives the attacks a second. Pure: plain data in, plain data out. DX6b draws it on the Offence tab.
// Not in the number yet, and said so: minion supports, the passive tree and gear, minion life and armour, and how often the minions reach the enemy.
import type { ActiveEntry } from '../gemDataLib';
import { atLevel, minionLevel } from '../minionDataLib';
import type { ConstantsData, MinionData, MinionType } from '../minionDataLib';
import { valueAt } from './supportMaths';
import { fmt } from './view';

export const BASIC_ATTACK = 'MinionMeleeStep';
export type MinionStatus = 'ok' | 'no-minion-data' | 'not-minion' | 'companion' | 'no-type' | 'own-skills' | 'no-attack';
export interface MinionHit { base: number; min: number; max: number; average: number }
export interface MinionStep { step: string; from: string; value: string }
export interface MinionUse {
  status: MinionStatus; skill: string; gemLevel: number; minion: string; minionLevel: number; count: number; hit: MinionHit | null; attackTime: number; attacksPerSecond: number;
  each: number; total: number; steps: MinionStep[]; notCounted: string[]; note: string;
}

const NOT_COUNTED = ['Minion supports', 'Passive tree and gear lines that start with "Minions deal"', 'Minion life and armour, and how often the minions reach the enemy'];
const tidy = (n: number): string => String(Number(n.toPrecision(4)));
const WAIT: Record<Exclude<MinionStatus, 'ok'>, string> = {
  'no-minion-data': 'The minion data is not here yet. It comes with the next game data update.',
  'not-minion': 'This skill does not summon a minion.',
  companion: 'Companions need the monster list, which is not fetched yet: not worked out.',
  'no-type': 'This minion is not in the minion data: not worked out.',
  'own-skills': 'This minion fights with its own skills, not a basic attack: not worked out yet.',
  'no-attack': 'This minion has no attack time in the data: not worked out.',
};

// The minion's average hit at a minion level: the ally damage table times the type's damage, spread both ways, whole numbers as in the game.
export function minionHit(type: Pick<MinionType, 'damage' | 'spread'>, level: number, c: Pick<ConstantsData, 'tables'>): MinionHit {
  const base = atLevel(c.tables.allyDamage, level) * type.damage;
  const min = Math.floor(base * (1 - type.spread));
  const max = Math.floor(base * (1 + type.spread));
  return { base, min, max, average: (min + max) / 2 };
}

// How many minions one use of the gem summons (skill_desired_initial_amount at the gem level), at least 1.
export function summonCount(skill: ActiveEntry, level: number): number {
  const st = skill.sets.flatMap((s) => s.stats).find((x) => x.stat === 'skill_desired_initial_amount');
  return st ? Math.max(1, Math.floor(valueAt(st.values, level))) : 1;
}

// One summon skill at a gem level, through the minion data. Nothing here is Path of Building's number: it is the same maths from the same tables.
export function minionUse(skill: ActiveEntry | null | undefined, gemLevel: number, minions: MinionData | null | undefined, c: ConstantsData | null | undefined): MinionUse {
  const empty: MinionUse = { status: 'not-minion', skill: skill?.name ?? '', gemLevel, minion: '', minionLevel: 0, count: 0, hit: null, attackTime: 0, attacksPerSecond: 0, each: 0, total: 0, steps: [], notCounted: [], note: '' };
  const stop = (status: Exclude<MinionStatus, 'ok'>, extra: Partial<MinionUse> = {}): MinionUse => ({ ...empty, ...extra, status, note: WAIT[status] });
  if (!skill?.minions?.length) return stop('not-minion');
  if (!minions || !c) return stop('no-minion-data');
  if (skill.types.includes('CreatesCompanion')) return stop('companion');
  const type = minions.minions.find((m) => m.id === skill.minions?.[0]);
  if (!type) return stop('no-type');
  const named = { minion: type.name };
  if (!type.skills.includes(BASIC_ATTACK)) return stop('own-skills', named);
  if (!(type.time > 0)) return stop('no-attack', named);
  const lvl = minionLevel(c, gemLevel);
  const hit = minionHit(type, lvl, c);
  const count = summonCount(skill, gemLevel);
  const perSecond = 1 / type.time;
  const each = hit.average * perSecond;
  const more = skill.minions.length > 1 ? ` The gem also summons ${skill.minions.slice(1).join(', ')}: not counted.` : '';
  const steps: MinionStep[] = [
    { step: 'Minion level', from: `gem level ${gemLevel}, minion level table`, value: String(lvl) },
    { step: 'Base damage', from: `ally damage at level ${lvl}: ${tidy(atLevel(c.tables.allyDamage, lvl))} x ${type.damage} (${type.name} damage)`, value: fmt(hit.base, 1) },
    { step: 'Physical hit', from: `spread +-${fmt(type.spread * 100)}%: ${hit.min}-${hit.max}`, value: fmt(hit.average, 1) },
    { step: 'Attacks a second', from: `attack time ${tidy(type.time)} s, basic melee attack, no skill multiplier`, value: fmt(perSecond, 2) },
    { step: 'Minion supports', from: 'not worked out yet', value: '-' },
    { step: 'Passive tree and gear', from: '"Minions deal" lines join later, kept apart from your own damage', value: '-' },
    { step: `Damage a second, one ${type.name.toLowerCase()}`, from: '', value: fmt(each, 1) },
  ];
  if (count > 1) steps.push({ step: `x ${count} ${type.name.toLowerCase()}s`, from: `the gem summons ${count}`, value: fmt(each * count, 1) });
  return { ...empty, status: 'ok', minion: type.name, minionLevel: lvl, count, hit, attackTime: type.time, attacksPerSecond: perSecond, each, total: each * count, steps, notCounted: NOT_COUNTED, note: `Spreads and rounds as the game does. ${NOT_COUNTED.join('; ')} are not in this number.${more}` };
}
