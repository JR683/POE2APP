// REC2a: Recommendations advice: story stage, equipped gems, why and how per gap, stats for every slot, clean tags, smarter supports.
import { campaignView } from './campaignLib';
import type { Zone } from './gameLogLib';
import { tagWord } from './offence/gemLibrary';
import type { GemSet } from './offence/gemLoader';
import type { Gap, GearRec, GearStats, Priority, RecCharacter, SupportPicks } from './recommendations';
import { isActiveSkill, weaponKind } from './recommendationsFallback';

export type StageId = 'act1' | 'act2' | 'act3' | 'act4' | 'endgame';
export interface Stage { id: StageId; label: string; level: number; source: 'log' | 'level'; zone: string | null; resTarget: number; tierMax: number; get: string }
export interface Tip { why: string; how: string[] }
export interface EquippedSkill { name: string; supports: string[]; active: boolean }
export interface Equipped { skills: EquippedSkill[]; supports: string[]; note: string }
export interface SlotStat { stat: string; why: string; priority: Priority }
export interface SlotGroup { slot: string; why: string; how?: string; stats: SlotStat[] }
export interface SupportRow { name: string; tier: number; does: string; priority: Priority; equipped: string | null; why: string; how: string }

const STAGES: Record<StageId, [string, number, number, string]> = {
  act1: ['Act 1 (early campaign)', 30, 2, 'Check town vendors each level-up, Transmute and Augment white or magic bases, and socket Runes (Desert, Glacial, Storm Runes give fire, cold, lightning resistance in armour).'],
  act2: ['Act 2 (mid campaign)', 50, 3, "Vendors, Regal Orbs on good magic items, Essences, Artificer's Orbs plus Runes, and better bases as they drop."],
  act3: ['Act 3 (late campaign)', 60, 4, 'Essences and Regal Orbs on good bases, Runes in every socket; start saving Exalted Orbs.'],
  act4: ['Acts 4 to 6 (late campaign)', 75, 5, 'Exalted Orbs on decent rares, Essences, Soul Cores in sockets, cheap resistance rares from trade.'],
  endgame: ['Endgame (Waystones and maps)', 75, 5, 'Trade for resistances plus Life, Exalted and Chaos Orbs with Omens, Soul Cores in sockets, higher Waystone tiers.'],
};
const STAGE_TIERS: [StageId, number][] = [['act1', 16], ['act2', 32], ['act3', 45], ['act4', 65], ['endgame', 999]];

const stageOf = (id: StageId, level: number, source: 'log' | 'level', zone: string | null): Stage => {
  const [label, resTarget, tierMax, get] = STAGES[id];
  return { id, label, level, source, zone, resTarget, tierMax, get };
};

// From the Game Log zone when its level is within 5 of this character, else from the level.
export function stageFor(level: number, log?: { zone: Zone | null; level: number | null } | null): Stage {
  const z = log?.zone ?? null;
  if (z && (!log?.level || Math.abs(log.level - level) <= 5)) {
    if (z.map || (z.level ?? 0) >= 65) return stageOf('endgame', level, 'log', z.name);
    const act = campaignView({ char: '', cls: '', level, zone: z }, []).act;
    if (act) return stageOf(act === 1 ? 'act1' : act === 2 ? 'act2' : act === 3 ? 'act3' : 'act4', level, 'log', z.name);
  }
  return stageOf(STAGE_TIERS.find(([, hi]) => level <= hi)![0], level, 'level', null);
}

// Imported skill and support gems; non-gem skills such as Thorns are kept but not active.
export function equippedGems(c: RecCharacter | null, set: GemSet | null | undefined): Equipped {
  const skills = (c?.offence?.groups ?? []).filter((g) => g.enabled && g.name).map((g) => ({ name: g.name, supports: g.supports, active: isActiveSkill(set, g.name) }));
  const supports = [...new Set(skills.flatMap((s) => s.supports))];
  const real = skills.filter((s) => s.active);
  const note = !real.length
    ? 'No skill gems were imported' + (skills.length ? ' (the build only has ' + skills.map((s) => s.name).join(', ') + ')' : '') + '. Add your skill gems on the Skills tab in Path of Building and import again.'
    : real.length + ' skill gem(s) and ' + supports.length + ' support gem(s) imported.';
  return { skills, supports, note };
}

const num = (s: string): number | null => {
  const m = /(-?[0-9]+)%/.exec(s);
  return m ? Number(m[1]) : null;
};

// Why a defence gap hurts and how to close it now.
export function gapTip(g: Gap, st: Stage): Tip & { onTrack: boolean } {
  if (g.id.startsWith('res-')) {
    const type = g.id.slice(4);
    const now = num(g.title) ?? 0;
    const target = type === 'chaos' ? (st.id === 'endgame' || st.id === 'act4' ? 30 : 0) : st.resTarget;
    const onTrack = now >= target;
    const why = (type === 'chaos' ? 'Chaos hits and Poison' : 'Every ' + type + ' hit and ' + type + ' ailment') + ' gets bigger for each point you are under the cap. A good target for ' + st.label + ' is ' + target + '%' + (onTrack ? ', and you are there.' : '; you have ' + now + '%.') + '';
    const how = ['Look for ' + (type === 'chaos' ? 'Chaos' : type + ' or all Elemental') + ' Resistance on rings, amulet, belt, boots and gloves first; they are the cheapest slots.', st.get];
    return { why, how, onTrack };
  }
  const tips: Record<string, Tip> = {
    'weakest-hit': { why: 'Your weakest hit type is what kills you first.', how: ['Raise the resistance or Armour, Evasion or Energy Shield that covers that type.', 'More Life or Energy Shield raises every max hit at once.'] },
    pool: { why: 'Life plus Energy Shield is how much one hit can take.', how: ['Take +Life on every armour piece, belt and jewellery.', st.get] },
    mitigation: { why: 'Without Armour or Evasion every hit lands in full.', how: ['Wear armour pieces with Armour or Evasion bases that match your attributes.', 'Iron Runes and % Armour or Evasion passives.'] },
  };
  return { ...(tips[g.id] ?? { why: g.why, how: [st.get] }), onTrack: false };
}

const SLOT_WHY: [RegExp, string][] = [
  [/Boots/, 'Boots are the only slot with Movement Speed, which you need to dodge and clear faster.'],
  [/Helmet|Body Armour|Gloves/, 'Armour pieces carry most of your Life, defence and resistances.'],
  [/Ring|Amulet|Belt/, 'Jewellery and the belt are where resistances and Life come cheapest.'],
  [/^Weapon 2/, 'The off-hand is a shield, focus, quiver or second weapon: it should add damage or defence.'], // H7
  [/^Weapon/, 'Your weapon sets most of the damage of an attack, and a caster weapon carries spell levels and damage.'],
  [/^(Flask|Charm)/, 'Flasks and charms are cheap to improve: a magic one adds recovery or a useful effect.'],
  [/^Jewel/, 'A jewel socket costs a passive point, so the jewel in it should carry several lines you use.'],
];

// Why a weak slot matters and how to upgrade it now.
export function gearTip(r: GearRec, st: Stage): Tip {
  const why = (SLOT_WHY.find(([re]) => re.test(r.slot))?.[1] ?? 'This slot is weak.') + ' Missing: ' + r.reasons.join('; ') + '.';
  // H7: weapons, off-hands, flasks, charms and jewels get their own advice.
  const first = /^Weapon 2/.test(r.slot) ? 'Replace ' + r.item + ' with an off-hand that adds damage for your skill, or Life, defence and resistances.'
    : /^Weapon/.test(r.slot) ? 'Replace ' + r.item + ' with a weapon that has damage, speed or + skill level lines for your skill.'
      : /^(Flask|Charm)/.test(r.slot) ? 'Swap ' + r.item + ' for a magic one with a recovery or utility mod (a Transmutation Orb makes one).'
        : /^Jewel/.test(r.slot) ? 'Replace ' + r.item + ' with a jewel that has three or four lines you use (damage for your skill, Life or defence).'
          : 'Replace ' + r.item + ' with an item that has Life and at least one resistance' + (/Boots/.test(r.slot) ? ', plus Movement Speed' : '') + '.';
  const how = [first, st.get];
  return { why, how };
}

type Arch = 'attack' | 'spell' | 'minion';
const S = (stat: string, why: string, priority: Priority): SlotStat => ({ stat, why, priority });

// Stats for every slot, from the skill, weapon and stage.
export function slotStats(c: RecCharacter | null, gs: GearStats | null, st: Stage): SlotGroup[] {
  const have = new Set((gs?.tags ?? []).map((t) => t.toLowerCase()));
  const arch: Arch = have.has('minion') ? 'minion' : have.has('spell') && !have.has('attack') ? 'spell' : 'attack';
  const w = c ? weaponKind(c) : null;
  const d = c?.defence ?? {};
  const base = (d.EnergyShield ?? 0) > Math.max(d.Armour ?? 0, d.Evasion ?? 0) ? 'Energy Shield' : (d.Evasion ?? 0) > (d.Armour ?? 0) ? 'Evasion' : (d.Armour ?? 0) > 0 ? 'Armour' : arch === 'attack' ? 'Armour' : 'Energy Shield';
  const skill = gs?.skill ?? 'your skill';
  const wName = w ? w.item + ' (' + w.kind.kind + ')' : 'your weapon';
  const two = !c?.gear?.some((g) => g.slot === 'Weapon 2');
  const lvl = arch === 'spell' ? 'Spell' : arch === 'minion' ? 'Minion' : w?.kind.group === 'Melee' || !w ? 'Melee' : 'Projectile';
  const res = S('Fire, Cold and Lightning Resistance', 'Target ' + st.resTarget + '% each for ' + st.label + '.', 'high');
  const life = S('+# to maximum Life', 'Raises every max hit.', 'high');
  const fromSkill = (group: string) => (gs?.stats ?? []).filter((s) => s.group === group).map((s) => S(s.stat, s.why, s.priority));
  const wStats = arch === 'spell'
    ? [S('+# to Level of all Spell Skills', skill + ' scales with its gem level.', 'high'), S('% increased Spell Damage', 'More damage for every cast.', 'high')]
    : arch === 'minion' ? [S('+# to Level of all Minion Skills', 'Stronger minions.', 'high'), S('+# to Spirit', 'Spirit keeps more minions up.', 'high')]
      : [S('% increased Physical Damage', skill + ' scales from the base damage of ' + wName + '.', 'high'), S('Adds # to # Physical Damage', 'Flat weapon damage is multiplied by everything else.', 'high'), S('% increased Attack Speed', 'More hits per second with ' + skill + '.', 'medium'), S('+#% to Critical Hit Chance', 'Only worth it once you build crits.', 'low')];
  const merge = (a: SlotStat[], b: SlotStat[]) => [...a, ...b.filter((x) => !a.some((y) => y.stat === x.stat))];
  const off = w?.kind.kind === 'Bow' ? ['Quiver', 'Added damage, attack speed and projectile stats.']
    : arch === 'spell' || arch === 'minion' ? ['Off-hand (Focus)', 'A focus adds Energy Shield and spell or minion stats.']
      : two ? ['Off-hand', 'Empty with a two-handed weapon; else a shield for Block or a second weapon.']
        : ['Off-hand (Shield or second weapon)', 'A shield adds Block, Life and resistances; a second weapon adds damage.'];
  const out: SlotGroup[] = [
    { slot: 'Weapon', why: 'Your damage starts here: ' + skill + ' with ' + wName + '.', stats: merge(wStats, fromSkill('weapon')) },
    { slot: off[0], why: off[1], stats: [life, res, S(arch === 'attack' ? 'Block chance or added damage' : '+# to maximum Energy Shield', 'Extra defence or damage.', 'medium')] },
    { slot: 'Body Armour', why: 'The biggest defence base; pick ' + base + '.', stats: [life, S('% increased ' + base, 'Your main mitigation layer.', 'high'), res, S('Sockets for Runes', 'Each socket is another resistance or defence Rune.', 'medium')] },
    { slot: 'Helmet', why: 'Life, defence and resistances.', stats: [life, res, S(arch === 'attack' ? '+# to Accuracy Rating' : '+# to maximum Mana', arch === 'attack' ? 'Attacks that miss do nothing.' : 'Keeps you casting.', 'low')] },
    { slot: 'Gloves', why: 'Gloves can roll damage for ' + skill + ' as well as defence.', stats: [arch === 'attack' ? S('Adds # to # Physical Damage to Attacks', 'Flat damage for every attack.', 'high') : S('% increased Cast Speed', 'Faster casts.', 'medium'), arch === 'attack' ? S('% increased Attack Speed', 'More hits per second.', 'medium') : S('+# to maximum Energy Shield', 'More pool.', 'medium'), life, res] },
    { slot: 'Boots', why: 'Movement Speed first: faster play and easier dodging.', stats: [S('% increased Movement Speed', 'Only boots roll it; aim for 20% or more.', 'high'), life, res] },
    { slot: 'Belt', why: 'A cheap slot for Life, resistances and charm or flask stats.', stats: [life, res, S('Charm slots and Flask recovery', 'More charms and better flasks keep you alive.', 'medium'), S('+# to Strength', 'Strength gives Life and meets gear needs.', 'low')] },
    { slot: 'Rings and Amulet', why: 'The best slots to fix resistances and add damage.', stats: merge([res, life, S('+# to Level of all ' + lvl + ' Skills (amulet)', 'Every ' + lvl.toLowerCase() + ' gem, ' + skill + ' included, gains a level.', 'high'), S('+# to Spirit (amulet)', 'Spirit runs auras, buffs and minions.', 'medium'), S('Chaos Resistance', 'Hard to find elsewhere.', 'medium')], fromSkill('jewellery').concat(fromSkill('armour'))) },
  ];
  return out.map((x) => ({ ...x, how: SLOT_HOW.find(([k]) => x.slot.startsWith(k))?.[1] }));
}

const SLOT_HOW: [string, string][] = [
  ['Weapon', 'Check vendors and drops for a higher base each act; a better base often beats a magic item with mods.'],
  ['Quiver', 'Vendors sell quivers; take added damage and attack speed.'],
  ['Off-hand', 'Shields, foci and quivers are cheap at vendors; take Life and a resistance.'],
  ['Body', 'Pick a base that matches your attributes, then fill its sockets with Runes.'],
  ['Helmet', 'Easy to fill with Life and a resistance from vendors or Essences.'],
  ['Gloves', 'Added damage gloves are a big jump for attacks; keep one resistance on them.'],
  ['Boots', 'Buy any boots with Movement Speed you see at vendors; fix Life and resistances later.'],
  ['Belt', 'Belts roll Life and resistances often; a good one fixes a resistance gap.'],
  ['Rings', 'Fix resistances here first; amulets can also roll +Level of skills and Spirit.'],
];

const JUNK = ['grants_active_skill', 'strength', 'dexterity', 'intelligence', 'support', 'lineage', 'sustained', 'payoff', 'conditional', 'repeatable', 'meta'];
// The player-facing gem tags of a skill.
export function cleanTags(set: GemSet | null | undefined, skill: string): string[] {
  const gem = set?.gems?.gems.find((g) => !g.support && g.name === skill);
  return gem ? gem.tags.filter((t) => !JUNK.includes(t)).map(tagWord) : [];
}

const NUMERAL = [' I', ' II', ' III', ' IV', ' V'];
const family = (n: string): string => NUMERAL.reduce((s, r) => (s.endsWith(r) ? s.slice(0, -r.length) : s), n);
// Stat text without zero flags.
export function cleanDoes(t: string): string {
  const parts = t.split(', ').filter((p) => !/: 0$/.test(p)).map((p) => p.replace(/^(support |non skill base |base )/, ''));
  return parts.length ? parts.join(', ') : 'A special effect; see the gem in game.';
}
const SUP_WHY: [RegExp, string][] = [
  [/Rapid|Frantic/, 'More attacks per second'], [/Heavy Swing|Brutality|Heft/, 'More physical damage'], [/Elemental|Attunement|Penetration/, 'Elemental damage'],
  [/Rage/, 'Builds Rage on melee hits for more damage'], [/Bleed|Deep Cuts|Haemo/, 'Bleeding damage over time'], [/Poison/, 'Poison damage over time'],
  [/Execute/, 'Finishes low-life enemies'], [/Crit/, 'Critical hits'], [/Armour|Demolish/, 'Breaks enemy Armour so physical hits land harder'],
  [/Chain|Multishot|Fork|Pierce/, 'More projectiles or chains'], [/Cast|Spell|Controlled/, 'More spell damage or cast speed'],
];

// One tier per support family (equipped, else the best this stage can cut), with why and how.
export function supportRows(sp: SupportPicks | null, set: GemSet | null | undefined, eq: Equipped, st: Stage, top = 10): SupportRow[] {
  if (!sp?.found) return [];
  const tier = (n: string) => set?.gems?.gems.find((g) => g.support && g.name === n)?.tier ?? 0;
  const own = eq.skills.find((s) => s.name === sp.skill);
  const rows: SupportRow[] = [];
  for (const p of sp.picks) {
    const t = tier(p.name);
    const f = family(p.name);
    const i = rows.findIndex((r) => family(r.name) === f);
    const on = own?.supports.includes(p.name) ? 'linked to ' + sp.skill : eq.supports.includes(p.name) ? 'in your build' : null;
    if (i >= 0 && (rows[i].equipped || (!on && !(t > rows[i].tier && t <= st.tierMax)))) continue;
    const why = (SUP_WHY.find(([re]) => re.test(p.name))?.[1] ?? 'Fits the tags of ' + sp.skill) + ' for ' + sp.skill + '.';
    const how = on ? 'Already equipped (' + on + ').' : t === 0 ? 'A special support, not cut from Uncut Support Gems.' : 'Cut it from a level ' + t + ' or higher Uncut Support Gem' + (t > st.tierMax ? '; those usually drop later than ' + st.label + '.' : '.');
    const row = { name: p.name, tier: t, does: cleanDoes(p.does), priority: p.priority, equipped: on, why, how };
    if (i >= 0) rows[i] = row;
    else rows.push(row);
  }
  const later = (r: SupportRow) => (r.equipped ? 0 : r.tier === 0 || r.tier > st.tierMax ? 2 : 1);
  return rows.sort((a, b) => later(a) - later(b)).slice(0, top);
}
