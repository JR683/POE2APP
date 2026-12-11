// ASH10: 1.0 Combust hits with your weapon (a damage multiplier, its physical converted to fire) and 1.0 Herald of Ash ignites as though it
// dealt a share of the overkill as fire. Both shapes of the gem data (0.5 and 1.0) keep working.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import constRaw from '../../../data/game/constants.json?raw';
import skillsRaw from '../../../data/game/gem-skills.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import { loadPack } from '../defence/pack';
import type { ActiveEntry } from '../gemDataLib';
import { rulesFor } from '../gemRulesLib';
import type { GemRules } from '../gemRulesLib';
import { parseConstants } from '../minionDataLib';
import { heraldBurn } from './ailment';
import DotCard from './DotCard';
import type { GemSet } from './gemLoader';
import type { PoolMods } from './modPool';
import { providerUse } from './providers';
import type { Ctx } from './providers';
import type { HitType } from './supportMaths';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const DATA = JSON.parse(skillsRaw) as { dataPatch: string | null; skills: ActiveEntry[] };
const RULES = rulesFor(JSON.parse(rulesRaw) as GemRules, DATA.dataPatch);
const st = (stat: string, values: number | number[]) => ({ stat, values });
const P = (inc: Partial<Record<HitType, number>> = {}): PoolMods => ({
  inc: { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0, ...inc },
  more: { physical: 1, fire: 1, cold: 1, lightning: 1, chaos: 1 },
  speedInc: 0,
});
const asked: boolean[] = [];
function ctx(more: Partial<Ctx> = {}, pool: PoolMods = P()): Ctx {
  const pick = (...a: [string[], boolean]): PoolMods => {
    asked.push(a[1]);
    return pool;
  };
  return { rules: RULES, power: 20, pool: pick, ...more };
}
const EMP = [st('warcry_empowers_per_X_monster_power', 10), st('warcry_empowers_per_X_monster_power_mp_cap', 50)];
const INF: ActiveEntry = {
  effect: 'InfernalCryPlayer',
  name: 'Infernal Cry',
  types: ['Warcry'],
  castTime: 0.8,
  levels: { cooldown: 8 },
  sets: [{ label: 'Infernal Cry', flags: [], stats: [...EMP, st('infernal_cry_exerted_attack_all_damage_%_to_gain_as_fire_%', [30, 31, 32])] }],
};
// 1.0: no flat fire any more, a damage multiplier (level 3: 0.61) and all of the physical as fire.
const COMB10: ActiveEntry = {
  effect: 'InfernalCryCorpseExplosionPlayer',
  name: 'Combust',
  types: ['Fire', 'Triggered', 'Area', 'Hit', 'Attack'],
  castTime: 1,
  levels: { baseMultiplier: [0.5, 0.55, 0.61] },
  sets: [
    {
      label: 'Combust',
      flags: ['area', 'hit'],
      stats: [st('infernal_cry_explosion_fire_damage_+%_final_per_corpse_power', 10), st('active_skill_base_physical_damage_%_to_convert_to_fire', 100)],
    },
  ],
};
const W = { physical: { min: 215, max: 320 } };
// 1.0: ignites as though it dealt 30% to 49% of the overkill as fire (level 4: 33%).
const ASH10_SETS = [
  { label: 'Buff', flags: [], stats: [st('herald_of_ash_overkill_threshold_%', 20)] },
  { label: 'Explosion', flags: ['always_ignite'], stats: [st('herald_of_ash_%_overkill_damage_as_fire_attack_damage', [30, 31, 32, 33, 34])] },
];
const ASH10: ActiveEntry = { effect: 'HeraldOfAshPlayer', name: 'Herald of Ash', types: ['Buff', 'Attack', 'Herald'], castTime: 0, levels: {}, sets: ASH10_SETS };

describe('ASH10: Combust from 1.0 is a weapon attack', () => {
  it('level 3 on a 215 to 320 weapon: 131.15 to 195.2 fire, with attack lines (+50% fire), once a corpse', () => {
    asked.length = 0;
    const e = providerUse(INF, 3, 30, ctx({ weapon: W }, P({ fire: 50 })), [COMB10]).events[0];
    expect([e.label, e.per, e.types]).toEqual(['Combust', 'corpse', 'fire']);
    expect(e.min).toBeCloseTo(131.15 * 1.5, 6);
    expect(e.max).toBeCloseTo(195.2 * 1.5, 6);
    expect(asked).toContain(true);
  });
  it('10% more for each point of corpse power, as before', () => {
    const e = providerUse(INF, 3, 30, ctx({ weapon: W, corpsePower: 2 }), [COMB10]).events[0];
    expect(e.max).toBeCloseTo(195.2 * 1.2, 6);
    expect(e.note).toBe('');
  });
  it('with no weapon numbers it says so instead of leaving Combust out', () => {
    const u = providerUse(INF, 3, 30, ctx(), [COMB10]);
    expect(u.events).toEqual([]);
    expect(u.later).toEqual(["Combust is not worked out yet (it needs your weapon's damage)"]);
  });
});

describe('ASH10: Herald of Ash from 1.0', () => {
  it('level 4: as though 33% of the overkill were fire, 6.6% of the overkill a second at the 20% ignite rate', () => {
    const b = heraldBurn(ASH10, 4, RULES, 20)!;
    expect([b.pctPerSec, b.threshold, b.asFire]).toEqual([6.6, 20, 33]);
    expect(b.note).toBe(
      'ignites as though it dealt 33% of the overkill as fire, 6.6% of the overkill a second: an ignite: does not stack with the ignite from your hit, the stronger one counts',
    );
  });
  it('with no ignite rate in the rules file the burn is still listed, with no number', () => {
    const b = heraldBurn(ASH10, 4, RULES)!;
    expect(b.pctPerSec).toBe(0);
    expect(b.note).toContain('the ignite rate is not in the rules file');
  });
  it('the Damage over time card lists the 1.0 burn with the rate of the 1.0 rules', () => {
    const skills = SET.skills!.skills.map((s) => (s.name === 'Herald of Ash' ? { ...s, sets: ASH10_SETS } : s));
    const set = { ...SET, skills: { ...SET.skills!, skills } } as GemSet;
    const C = parseConstants(constRaw)!;
    const props = { offence: OFFENCE, pool: POOL, ws: WS, cls: 'One Hand Mace', skills: SKILL_DATA, level: 80 };
    const html = renderToStaticMarkup(createElement(DotCard, { ...props, set, tables: C.tables, pack: loadPack(JSON.parse(raw10)), consts: C.game }));
    expect(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).toContain('Herald of Ash burn is an ignite ignites as though it dealt 33% of the overkill as fire, 6.6% of the overkill a second');
  });
});

describe('ASH10: the gem data on disk, 0.5 or 1.0', () => {
  it('Herald of Ash gives a burn and Combust a hit for each corpse', () => {
    const ash = DATA.skills.find((s) => s.name === 'Herald of Ash')!;
    expect(heraldBurn(ash, 20, RULES, 20)!.pctPerSec).toBeGreaterThan(0);
    const inf = DATA.skills.find((s) => s.name === 'Infernal Cry')!;
    const comb = DATA.skills.find((s) => s.effect === 'InfernalCryCorpseExplosionPlayer')!;
    const u = providerUse(inf, 20, 0, ctx({ weapon: W, corpsePower: 1 }), [comb]);
    expect(u.events.filter((e) => e.label === 'Combust' && e.max > 0)).toHaveLength(1);
  });
});
