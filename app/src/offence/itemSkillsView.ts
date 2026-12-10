// P10d: the rows of the Offence tab's "Skills from items" card, from the character's skill groups and the skill lists in the game data. Pure and free of typed numbers:
// every number comes from skills.json (Path of Building 2's skill files), and a skill the data does not have says so.
import { levelValue } from '../skillDataLib';
import type { ItemSkill, PerLevel, SkillData } from '../skillDataLib';
import type { Offence } from './skills';

export type ItemSkillTone = 'derived' | 'unverified' | 'assumed' | 'confirmed';
export interface ItemSkillRow { name: string; level: string; from: string; chip: string; tone: ItemSkillTone; text: string }
type Said = Pick<ItemSkillRow, 'chip' | 'tone' | 'text'>;

const num = (x: number): string => String(Math.round(x * 100) / 100);
const at = (v: PerLevel | null, level: number): number | null => (v === null ? null : levelValue(v, level));
const TYPE = /(physical|fire|cold|lightning|chaos|elemental)/;

interface Range { text: string; added: boolean }
// A "minimum" stat and the "maximum" stat of the same name make one range, such as "55 to 128 physical" or "6 to 10 physical per 15 shield armour".
function ranges(s: ItemSkill, level: number): Range[] {
  const all = [...s.constants.map((c) => ({ stat: c.stat, v: c.value })), ...s.stats.map((t) => ({ stat: t.stat, v: levelValue(t.values, level) }))];
  const out: Range[] = [];
  for (const lo of all) {
    const hi = lo.stat.includes('minimum') ? all.find((x) => x.stat === lo.stat.replace('minimum', 'maximum')) : undefined;
    if (!hi) continue;
    const per = /_per_(\d+)_([a-z_]+)$/.exec(lo.stat);
    out.push({ text: `${num(lo.v)} to ${num(hi.v)} ${TYPE.exec(lo.stat)?.[1] ?? 'damage'}${per ? ` per ${per[1]} ${per[2].replace(/_/g, ' ')}` : ''}`, added: lo.stat.includes('added') });
  }
  return out;
}

function describeItem(s: ItemSkill, level: number): Said {
  const r = ranges(s, level);
  const base = r.filter((x) => !x.added).map((x) => x.text);
  const added = r.filter((x) => x.added).map((x) => x.text);
  const mult = at(s.mult, level);
  const cooldown = at(s.cooldown, level);
  const crit = at(s.crit, level);
  const time = at(s.attackTime, level);
  if (s.kind === 'block') {
    const hit = [mult === null ? '' : `${num(mult)} times`, crit === null ? '' : `${num(crit)}% critical hit chance`, ...added.map((a) => `plus ${a}`)].filter(Boolean).join(', ');
    return { chip: 'Block skill', tone: 'assumed', text: `A block skill: it blocks incoming hits while it is active.${hit ? ` It also has a hit part (${hit}); that is not worked out.` : ''}` };
  }
  if (s.kind === 'buff') {
    return {
      chip: base.length ? 'Damage, not a DPS skill' : 'Buff', tone: 'derived',
      text: `A buff or ongoing skill: it does not attack by itself, so it has no damage per second here.${base.length ? ` Its own hit part is ${base.join(' and ')} (base, before your modifiers).` : ''}`,
    };
  }
  if (s.kind === 'attack') {
    const convert = s.constants.map((c) => ({ m: /_base_([a-z]+)_damage_%_to_convert_to_([a-z]+)$/.exec(c.stat), v: c.value })).filter((x) => x.m).map((x) => `${num(x.v)}% of the ${x.m?.[1]} damage is converted to ${x.m?.[2]}.`);
    const pierce = s.constants.filter((c) => c.stat.endsWith('targets_to_pierce')).map((c) => `Pierces ${num(c.value)} ${c.value === 1 ? 'target' : 'targets'}.`);
    const timing = [cooldown ? `${num(cooldown)} second cooldown` : '', crit === null ? '' : `${num(crit)}% critical hit chance`, time ? `${num(time / 1000)} second attack time` : ''].filter(Boolean).join(', ');
    const text = [
      mult === null ? '' : `Hits for ${num(mult)} times its base damage.`,
      base.length ? `Base ${base.join(' and ')}${added.length ? `, plus ${added.join(' and ')}` : ''}.` : added.length ? `Plus ${added.join(' and ')}.` : '',
      ...convert, ...pierce, timing ? `${timing}.` : '', 'Not worked out yet.',
    ].filter(Boolean).join(' ');
    return { chip: 'Damage, not worked out yet', tone: 'unverified', text };
  }
  return { chip: s.kind === 'spell' ? 'Spell, not worked out yet' : 'Not worked out yet', tone: 'assumed', text: 'The game data has numbers for this skill, but the app does not work this kind of skill out yet.' };
}

// One row for each enabled skill the character gets from an item or from the game (its default attack), in the order of the build.
export function itemSkillRows(o: Offence | undefined, data: SkillData | null): ItemSkillRow[] {
  const out: ItemSkillRow[] = [];
  for (const g of o?.groups ?? []) {
    if (!g.enabled || !g.name || !g.source || out.some((r) => r.name === g.name)) continue;
    const fromItem = g.source.startsWith('Item:');
    const from = fromItem ? g.source.split(':').slice(2).join(':').split(',')[0].trim() || 'an item' : 'the game';
    const item = data?.itemSkills?.find((s) => s.name === g.name);
    let said: Said;
    if (item) said = describeItem(item, g.level > 0 ? g.level : 1);
    else if (data?.skills.some((s) => s.name === g.name)) {
      said = { chip: 'Damage, weapon attack', tone: 'confirmed', text: fromItem ? "A weapon attack: the app works it out from the game's skill data and your weapon." : "Your default attack, worked out from the game's skill data and your weapon." };
    } else said = { chip: 'Not in the skill data', tone: 'assumed', text: 'The game data has no numbers for this skill yet. It refreshes by itself within the hour.' };
    out.push({ name: g.name, level: fromItem && g.level > 0 ? String(g.level) : fromItem ? '-' : 'default', from, ...said });
  }
  return out;
}
