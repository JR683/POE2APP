// DX4: a build with a main slam attack and the cries, heralds and curses around it. The skills are the game's own data, one level each.
import dmgRaw from '../../../data/gems/dmg-rules.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from '../defence/pack';
import { parseGameIndex, trimBases } from '../gameDataLib';
import type { ActiveEntry, SupportEntry } from '../gemDataLib';
import type { SkillData } from '../skillDataLib';
import { parseDmgRules } from './enemy';
import type { GemSet } from './gemLoader';
import type { ModPool } from './modPool';
import type { Offence } from './skills';
import { SET as BASE } from './sources.fixture';
import { weaponOf } from './skillMaths';

const FM = {
  domain: 'item',
  release_state: 'released',
  name: 'Flanged Mace',
  item_class: 'One Hand Mace',
  properties: {
    attack_time: 645,
    critical_strike_chance: 500,
    physical_damage_min: 45,
    physical_damage_max: 67,
  },
};
const COUNTS = { bases: 1, weapons: 1 };
export const BASES = trimBases({ fm: FM });
export const INDEX = parseGameIndex(
  JSON.stringify({
    schema: 1,
    source: 's',
    fetchedAt: 't',
    dataPatch: '1.0.0',
    currentPatch: '1.0.0',
    counts: COUNTS,
    errors: [],
  }),
);
export const PACK = loadPack(JSON.parse(raw10));
export const HAMMER_DATA = {
  name: 'Forge Hammer',
  part: 'Forge Hammer',
  weapons: ['One Hand Mace'],
  mult: [3.54],
  speed: -30,
  cooldown: 8,
  uses: 1,
};
export const SKILL_DATA = {
  schema: 1,
  source: 's',
  commit: null,
  skills: [HAMMER_DATA],
} as unknown as SkillData;
export const POOL: ModPool = {
  lines: [],
  nodes: 0,
  missing: 0,
  items: 0,
  patch: null,
  table: true,
  noTree: false,
  noGear: false,
};
const ACTIVE = [
  { effect: 'BlasphemyPlayer', name: 'Blasphemy', types: [], castTime: 0, levels: {}, sets: [] },
  {
    effect: 'CurseOfRepulsionPlayer',
    name: 'Repulsion',
    types: ['AppliesCurse'],
    castTime: 0.5,
    levels: {},
    sets: [
      {
        label: 'Repulsion',
        flags: [],
        stats: [
          { stat: 'curse_repulsion_applies_X_fragility', values: 20 },
          { stat: 'skill_curses_cannot_apply_to_targets_above_level', values: 72 },
        ],
      },
    ],
  },
  {
    effect: 'ForgeHammerPlayer',
    name: 'Forge Hammer',
    types: ['Attack', 'Melee', 'Slam'],
    castTime: 1,
    levels: {},
    sets: [{ label: 'Fissures', flags: ['area'], stats: [], levels: {} }],
  },
  {
    effect: 'HeraldOfAshPlayer',
    name: 'Herald of Ash',
    types: ['Herald'],
    castTime: 0,
    levels: {},
    sets: [],
  },
  {
    effect: 'HeraldOfIcePlayer',
    name: 'Herald of Ice',
    types: ['Herald'],
    castTime: 0,
    levels: {},
    sets: [
      {
        label: 'Explosion',
        flags: ['attack'],
        stats: [{ stat: 'active_skill_base_physical_damage_%_to_convert_to_cold', values: 100 }],
        levels: { baseMultiplier: 1.44 },
      },
    ],
  },
  {
    effect: 'InfernalCryCorpseExplosionPlayer',
    name: 'Combust',
    types: [],
    castTime: 1,
    levels: {},
    sets: [
      {
        label: 'Combust',
        flags: [],
        stats: [
          { stat: 'infernal_cry_explosion_fire_damage_+%_final_per_corpse_power', values: 10 },
          { stat: 'secondary_minimum_base_fire_damage', values: 6 },
          { stat: 'secondary_maximum_base_fire_damage', values: 9 },
        ],
      },
    ],
  },
  {
    effect: 'InfernalCryPlayer',
    name: 'Infernal Cry',
    types: ['Warcry'],
    castTime: 0.8,
    levels: { cooldown: 8 },
    sets: [
      {
        label: 'Infernal Cry',
        flags: [],
        stats: [
          { stat: 'warcry_empowers_per_X_monster_power', values: 10 },
          { stat: 'infernal_cry_exerted_attack_all_damage_%_to_gain_as_fire_%', values: 32 },
        ],
      },
    ],
  },
  {
    effect: 'SeismicCryPlayer',
    name: 'Seismic Cry',
    types: ['Warcry'],
    castTime: 0.8,
    levels: { cooldown: 8 },
    sets: [
      {
        label: 'Seismic Cry',
        flags: [],
        stats: [
          { stat: 'seismic_cry_slam_skill_additional_aftershocks', values: 1 },
          { stat: 'secondary_minimum_base_physical_damage', values: 60 },
          { stat: 'secondary_maximum_base_physical_damage', values: 90 },
        ],
      },
    ],
  },
  {
    effect: 'VulnerabilityPlayer',
    name: 'Vulnerability',
    types: ['AppliesCurse'],
    castTime: 0.7,
    levels: {},
    sets: [
      {
        label: 'Vulnerability',
        flags: [],
        stats: [
          { stat: 'base_skill_buff_total_armour_-_to_grant', values: 3280 },
          { stat: 'skill_curses_cannot_apply_to_targets_above_level', values: 66 },
        ],
      },
    ],
  },
] as unknown as ActiveEntry[];
const BLAS = {
  effect: 'SupportBlasphemyPlayer',
  name: 'SupportBlasphemyPlayer',
  family: 'SupportBlasphemyPlayer',
  requires: [],
  excludes: [],
  adds: [],
  stats: [{ stat: 'support_blasphemy_curse_effect_+%_final', values: -44 }],
  flags: [],
} as unknown as SupportEntry;
const gem = (name: string, effect: string, parts?: string[]) => ({
  id: 'G/' + effect,
  name,
  effect,
  parts,
  support: false,
  gemType: '',
  tags: [],
  tier: 1,
  req: [0, 0, 0],
  maxLevel: 20,
  weapons: [],
});
const PARTS: Record<string, string[]> = {
  'Infernal Cry': ['InfernalCryCorpseExplosionPlayer'],
  Blasphemy: ['SupportBlasphemyPlayer'],
};
const GEMS = ACTIVE.filter((a) => a.name !== 'Combust').map((a) => gem(a.name, a.effect, PARTS[a.name]));
const dmg = parseDmgRules(dmgRaw, '0.5.5.10').set!;
export const SET = {
  ...BASE,
  dmg,
  gems: { ...BASE.gems!, gems: GEMS, supports: [], partSupports: [BLAS] },
  skills: { ...BASE.skills!, skills: ACTIVE },
} as unknown as GemSet;
const grp = (name: string, level: number, more: object = {}) => ({
  name,
  level,
  supports: [],
  enabled: true,
  set1: false,
  set2: true,
  slot: null,
  source: null,
  ...more,
});
const WEAPON = {
  slot: 'Weapon 1 Swap',
  name: "Sadist's Mercy",
  base: 'Flanged Mace',
  rarity: 'UNIQUE',
  quality: 20,
  lines: ['298% increased Physical Damage', '+5.48% to Critical Hit Chance', '20% increased Attack Speed'],
};
const EXTRAS = [
  { name: 'Vulnerability', level: 13, gemId: null },
  { name: 'Repulsion', level: 14, gemId: null },
];
export const OFFENCE = {
  main: 1,
  weaponSet: 2,
  weapon: WEAPON,
  offhand: null,
  stats: {},
  groups: [
    grp('Forge Hammer', 10),
    grp('Infernal Cry', 3),
    grp('Seismic Cry', 11),
    grp('Herald of Ice', 10),
    grp('Herald of Ash', 4),
    grp('Blasphemy', 14, { extras: EXTRAS }),
  ],
} as unknown as Offence;
export const WS = weaponOf(OFFENCE, BASES, INDEX, PACK);
