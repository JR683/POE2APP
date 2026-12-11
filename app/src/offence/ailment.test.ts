// DX5a: damage over time: a skill's own (Contagion), ignite, poison and bleeding from hits, Herald of Ash's burn, rules by patch.
import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import constRaw from '../../../data/game/constants.json?raw';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import { loadPack } from '../defence/pack';
import type { ActiveEntry } from '../gemDataLib';
import { checkGemRules, effectMath } from '../gemRulesLib';
import type { GemRules } from '../gemRulesLib';
import { parseConstants } from '../minionDataLib';
import {
  ailmentChances,
  ailmentRules,
  differs,
  dotFor,
  heraldBurn,
  igniteChance,
  thresholdAt,
} from './ailment';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import { damageUse } from './skillMaths';
import { evaluate } from './useModel';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const P05 = loadPack(JSON.parse(raw05));
const P10 = loadPack(JSON.parse(raw10));
const C = parseConstants(constRaw)!;
const RULES = (JSON.parse(rulesRaw) as GemRules).rules;
const CONTAGION_PER_MIN = [
  117, 169, 245, 332, 431, 544, 674, 822, 991, 1184, 1405, 1658, 1949, 2282, 2664, 3103, 3608, 4190, 4861,
  5635,
];
const CONTAGION = {
  effect: 'ContagionPlayer',
  name: 'Contagion',
  types: ['Spell', 'Area', 'Duration', 'DamageOverTime', 'Chaos'],
  castTime: 1,
  levels: {},
  sets: [
    {
      label: 'Contagion',
      flags: ['area', 'duration', 'spell'],
      stats: [
        { stat: 'base_skill_effect_duration', values: 5000 },
        { stat: 'base_chaos_damage_to_deal_per_minute', values: CONTAGION_PER_MIN },
      ],
    },
  ],
} as unknown as ActiveEntry;
const ASH = {
  effect: 'HeraldOfAshPlayer',
  name: 'Herald of Ash',
  types: ['Herald', 'DamageOverTime', 'Fire'],
  castTime: 0,
  levels: {},
  sets: [
    { label: 'Buff', flags: [], stats: [{ stat: 'herald_of_ash_overkill_threshold_%', values: 20 }] },
    {
      label: 'Explosion',
      flags: [],
      stats: [
        { stat: 'herald_of_ash_burning_%_overkill_damage_per_minute', values: [1000, 1020, 1040, 1060] },
      ],
    },
  ],
} as unknown as ActiveEntry;
const b = makeBasis({
  o: OFFENCE,
  set: SET,
  pool: POOL,
  pick: { enemy: 'boss', ticks: [] },
  level: 80,
  armourK: 10,
  weapon: WS?.damage,
});
const HAMMER = attackView(
  damageUse(OFFENCE, SET).use,
  b,
  { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace' },
  'one',
)!.result;

describe('DX5a: the rules come from the mechanics pack of the patch', () => {
  it('0.5 and 1.0 differ on bleeding, poison and ignite', () => {
    const a = ailmentRules(P05);
    const c = ailmentRules(P10);
    expect([a.ignite?.pct, a.ignite?.sec, a.poison?.pct, a.poison?.sec, a.bleed?.pct, a.bleed?.sec]).toEqual([
      20, 4, 20, 2, 15, 5,
    ]);
    expect([c.ignite?.pct, c.ignite?.sec, c.poison?.pct, c.poison?.sec, c.bleed?.pct, c.bleed?.sec]).toEqual([
      20, 5, 20, 4, 30, 8,
    ]);
    expect([c.poison?.from, c.poison?.stacks, c.ignite?.from]).toEqual([['physical', 'chaos'], 1, ['fire']]);
    expect(ailmentRules(null).ignite).toBeNull();
  });
  it("where the 1.0 rules differ from Path of Building's own constants (the PoB check says rule differs)", () => {
    expect(differs(ailmentRules(P10), C.game).map((d) => [d.what, d.app, d.pob])).toEqual([
      ['ignite lasts', 5, 4],
      ['poison lasts', 4, 2],
      ['bleeding lasts', 8, 5],
      ['bleeding deals', 30, 15],
    ]);
    expect(differs(ailmentRules(P05), C.game)).toEqual([]);
  });
  it('the new gem rules are valid and do their maths', () => {
    expect(checkGemRules(JSON.parse(rulesRaw))).toEqual([]);
    expect(effectMath('dotBase', 5635, 0)).toBeCloseTo(93.9167, 3);
    expect(effectMath('ailmentChance', 80, 40)).toBe(100);
  });
});

describe('DX5a: damage over time from real data', () => {
  it('Contagion level 20: 5,635 chaos a minute is 93.9 a second for 5 s, kept apart from the hit', () => {
    const r = evaluate({ skill: CONTAGION, level: 20, supports: [] }, undefined, RULES);
    expect(r.dot?.map((d) => [d.type, Number(d.perSecond.toFixed(1)), d.sec])).toEqual([['chaos', 93.9, 5]]);
    expect(r.perHit).toBe(0);
    expect(dotFor({ r, pack: P10, game: C.game, tables: C.tables, enemyLevel: 82 }).expected).toBeCloseTo(
      93.92,
      2,
    );
  });
  it("Forge Hammer's 303 fire from Infernal Cry: ignite 60.6 a second, 5.4% a hit against a level 36 enemy", () => {
    expect(HAMMER.hitByType.fire).toBeCloseTo(303, 0);
    expect(thresholdAt(C.tables, 36)).toBe(1123);
    const d = dotFor({ r: HAMMER, pack: P10, game: C.game, tables: C.tables, enemyLevel: 36 });
    expect(d.hits.map((h) => h.kind)).toEqual(['ignite']);
    const ig = d.hits[0];
    expect([ig.perSecond.toFixed(1), ig.chance?.toFixed(1), ig.sec]).toEqual(['60.6', '5.4', 5]);
    expect(ig.uptime).toBeCloseTo((5.396 / 100) * 0.125 * 5, 3);
    expect(d.expected).toBeCloseTo(60.6 * ig.uptime!, 1);
    expect(igniteChance(9000, 1123, 20)).toBe(100);
  });
  it('poison and bleeding need a chance from the gems; only the strongest instance counts', () => {
    expect(
      ailmentChances(
        [
          { stat: 'base_chance_to_poison_on_hit_%', value: 30 },
          { stat: 'x', value: 5 },
        ],
        RULES,
      ),
    ).toEqual({ poison: 30 });
    const d = dotFor({
      r: HAMMER,
      pack: P10,
      game: C.game,
      tables: C.tables,
      enemyLevel: 36,
      chances: { bleed: 100 },
    });
    const bl = d.hits.find((h) => h.kind === 'bleed')!;
    expect([bl.from.toFixed(1), bl.perSecond.toFixed(1), bl.sec, bl.uptime]).toEqual([
      '947.0',
      '284.1',
      8,
      1,
    ]);
    expect(d.hits.filter((h) => h.kind === 'bleed')).toHaveLength(1);
    expect(d.hits.some((h) => h.kind === 'poison')).toBe(false);
  });
  it('Herald of Ash level 4 burns 17.7% of the overkill a second, as an ignite that does not stack', () => {
    const burn = heraldBurn(ASH, 4, RULES)!;
    expect([burn.pctPerSec.toFixed(1), burn.threshold]).toEqual(['17.7', 20]);
    expect(burn.note).toContain('does not stack');
  });
});
