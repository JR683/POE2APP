// O7b: a test character for the tree and gear sources: Ice Nova with Spell Cascade, real 1.0.0 tree nodes (ids and names from GGG's export) and worn gear.
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import tableRaw from '../../../data/gems/mod-lines.json?raw';
import type { GearItem } from '../gear';
import type { ActiveEntry, GemData, SupportEntry } from '../gemDataLib';
import { rulesFor } from '../gemRulesLib';
import type { GemRules } from '../gemRulesLib';
import { parseModTable } from '../modLinesLib';
import type { ModTable } from '../modLinesLib';
import type { TreeData, TreeNode } from '../treeDataLib';
import type { GemSet } from './gemLoader';
import type { Offence } from './skills';

export const MODS = parseModTable(JSON.parse(tableRaw)) as ModTable;
const node = (id: number, name: string, stats: string[]): TreeNode => [id, 0, 0, 'n', name, stats, '', -1];
export const TREE = { schema: 1, source: 's', patch: '1.0.0', commit: null, classes: [], starts: {}, attr: {}, edges: [], rects: [], attrIcons: {}, frames: {}, frameSheetH: 0,
  nodes: [node(2335, 'Turn the Clock Forward', ['20% increased Spell Damage', '15% increased Projectile Speed for Spell Skills']),
    node(4833, 'Cold Damage', ['12% increased Cold Damage']), node(1543, 'Cast Speed', ['3% increased Cast Speed']),
    node(2955, 'Projectile Damage', ['10% increased Projectile Damage']),
    node(8782, 'Empowering Infusions', ['35% increased Spell Damage if you have consumed an Elemental Infusion Recently']),
    node(3281, 'Powerful Casting', ['2% increased Spell Damage per 10 Strength']),
    node(5501, 'Critical Overload', ['20% increased Critical Spell Damage Bonus', "20% increased Spell Damage if you've dealt a Critical Hit Recently"]),
    node(2211, 'Herald Damage', ['Herald Skills deal 20% increased Damage']), node(722, 'Attribute', ['+5 to any Attribute'])] } as TreeData;
const g = (slot: string, name: string, lines: string[]): GearItem => ({ slot, name, base: '', rarity: 'RARE', quality: 0, itemLevel: 80,
  armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: false, lines: lines.map((text) => ({ text, kind: 'explicit' as const })) });
export const GEAR = [g('Weapon 1', 'Gale Song', ['25% increased Spell Damage', '+1 to Level of all Spell Skills']), g('Gloves', 'Grim Grip', ['20% increased Attack Speed']),
  g('Ring 1', 'Frost Loop', ['10% increased Cold Damage']), g('Amulet', 'Rime Charm', ['8% increased Cast Speed']),
  g('Flask 1', 'Mana Flask', ['50% increased Spell Damage']), g('Weapon 1 Swap', 'Spare', ['50% increased Spell Damage'])];
export const NOVA: ActiveEntry = { effect: 'IceNovaPlayer', name: 'Ice Nova', types: ['Spell', 'Damage', 'Area', 'Cold', 'Cascadable'], castTime: 1, levels: {},
  sets: [{ label: 'Ice Nova', flags: ['area'], stats: [{ stat: 'spell_minimum_base_cold_damage', values: 131 }, { stat: 'spell_maximum_base_cold_damage', values: 196 }] }] };
export const CASCADE: SupportEntry = { effect: 'SupportSpellCascadePlayer', name: 'Spell Cascade', family: 'SpellCascade', requires: ['Cascadable'], excludes: [], adds: [], flags: [],
  stats: [{ stat: 'support_spell_cascade_number_of_cascades_per_side', values: 1 }, { stat: 'support_spell_cascade_damage_+%_final', values: -30 }] };
const STAMP = { schema: 1 as const, source: 's', commit: null, gemsCommit: null, dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f' };
const row = (name: string, effect: string, support: boolean) => ({ id: 'G/' + effect, name, effect, support, gemType: '', tags: [], tier: 1, req: [0, 0, 0] as [number, number, number], maxLevel: 20, weapons: [] });
const GEMS: GemData = { ...STAMP, counts: { gems: 2, supports: 1, skills: 1 }, prints: {}, supports: [CASCADE], gems: [row('Ice Nova', NOVA.effect, false), row('Spell Cascade', CASCADE.effect, true)] };
export const SET: GemSet = { gems: GEMS, skills: { ...STAMP, skills: [NOVA] }, rules: rulesFor(JSON.parse(rulesRaw) as GemRules, '0.5.5.10'), verified: [], errors: [] };
export const O: Offence = { main: 1, weaponSet: 1, weapon: null, offhand: null, stats: {},
  groups: [{ name: 'Ice Nova', level: 20, supports: ['Spell Cascade'], supportIds: ['G/SupportSpellCascadePlayer'], supportLevels: [1], enabled: true, set1: true, set2: true, slot: null, source: null }] };
const TREE_C = { version: '1_0', classId: 3, ascendancy: '', nodes: [2335, 4833, 1543, 2955, 8782, 3281, 5501, 2211, 722, 99999], str: [], dex: [], int: [], sockets: [] };
export const C = { offence: O, tree: TREE_C, gear: GEAR };
export const A = { pack: 3, allProjectilesHit: false };
export const INF = '35% increased Spell Damage if you have consumed an Elemental Infusion Recently';
