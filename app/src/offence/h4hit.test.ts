// H4: attack hit chance, player Accuracy against the enemy's Evasion. Formula from Path of Building (PoE2), dev branch:
// src/Modules/CalcDefence.lua calcs.hitChance = round(accuracy x 1.25 / (accuracy + evasion x 0.3) x 100), at least 5, at most 100,
// used for attacks in src/Modules/CalcOffence.lua (AccuracyHitChance). Accuracy: accuracy_rating_per_level 6 (src/Data/Misc.lua, CalcSetup.lua)
// and AccuracyPerDexBase 6 (src/Modules/Data.lua, CalcPerform.lua). Checked on 2026-12-14.
import { describe, expect, it } from 'vitest';
import tableRaw from '../../../data/gems/mod-lines.json?raw';
import { classifyLine, parseModTable } from '../modLinesLib';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import { accuracyOf, hitChanceOf, hitChancePct } from './hitChance';
import { buildModPool, pickPool } from './modPool';
import type { GearItem } from '../gear';
import { pobCheck } from './pobCheck';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const T = parseModTable(JSON.parse(tableRaw))!;
const TABLES = { monsterEvasion: Array(100).fill(1000), monsterArmour: Array(100).fill(1000) };
const use = damageUse(OFFENCE, SET).use;
const view = (dex: number | undefined, lines: string[] = []) => {
  const o = { ...OFFENCE, stats: { ...OFFENCE.stats, ...(dex === undefined ? {} : { Dex: dex }) } } as Offence;
  const more = buildModPool({ gear: [{ slot: 'Amulet', name: 'T', lines: lines.map((text) => ({ text, kind: 'explicit' })) }] as unknown as GearItem[], offence: { weaponSet: 1 } }, null, T).lines;
  const b = makeBasis({ o, set: SET, pool: { ...POOL, lines: [...POOL.lines, ...more] }, pick: { enemy: 'boss', ticks: [] }, level: 80, tables: TABLES, weapon: WS?.damage });
  return attackView(use, b, { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace', critBonus: 100 }, 'one')!;
};

describe('H4: attack hit chance', () => {
  it('uses the Path of Building (PoE2) hit chance formula', () => {
    expect([hitChancePct(1000, 1000), hitChancePct(3000, 500), hitChancePct(0, 2000), hitChancePct(5000, 0), hitChancePct(100, -1)]).toEqual([96, 45, 100, 5, 5]);
    expect(accuracyOf(80, 100, 50, 20)).toBe(1348);
    expect(hitChanceOf(80, undefined, 1000)).toBeNull();
    expect(hitChanceOf(80, 100, null)).toBeNull();
    expect(hitChanceOf(80, 100, 1000)).toEqual({ level: 80, dex: 100, flat: 0, inc: 0, accuracy: 1074, evasion: 1000, chance: 98 });
  });
  it('reads flat and increased Accuracy lines for attacks', () => {
    const c = (s: string) => {
      const r = classifyLine(s, T);
      return [r.status, r.mod?.kind, r.mod?.value, r.mod?.use];
    };
    expect(c('+120 to Accuracy Rating')).toEqual(['counted', 'acc', 120, 'attack']);
    expect(c('15% increased Accuracy Rating')).toEqual(['counted', 'accInc', 15, 'attack']);
    expect(c('+50 to Accuracy Rating with Bows')[0]).toBe('condition');
    const p = pickPool(['+120 to Accuracy Rating', '15% increased Accuracy Rating'].map((t) => ({ ...classifyLine(t, T), source: 'gear' as const, from: 'T' })), ['Attack'], 'attack', []);
    expect([p.acc, p.accInc]).toEqual([120, 15]);
  });
  it('the attack card counts misses: a Hit chance row, the damage a second and the maths', () => {
    const off = view(undefined);
    const on = view(100);
    expect([off.hit, on.hit?.chance]).toEqual([null, 98]);
    expect(on.result.perSecond.one).toBeCloseTo(off.result.perSecond.one * 0.98, 6);
    expect(on.result.perHit).toBeCloseTo(off.result.perHit, 6);
    const row = on.rows.find((r) => r.gem === 'Hit chance')!;
    expect([row.sub, row.fx[0].text]).toEqual(['accuracy 1,074 against enemy Evasion 1,000', '98% of attacks hit']);
    expect(on.tiles[2].sub).toContain('98% of attacks hit');
    expect(on.maths).toContain('hit chance: 1.25 x 1074 / (1074 + 0.3 x 1000 Evasion) = 98% (at least 5%, at most 100%)');
    expect(on.maths).toContain('accuracy: 6 x 79 levels + 6 x 100 Dexterity = 1074');
    expect(off.rows.some((r) => r.gem === 'Hit chance')).toBe(false);
    expect(off.notCounted).toContain('hit chance (import the build again to read Dexterity)');
    expect(view(100, ['+300 to Accuracy Rating']).hit?.accuracy).toBe(1374);
  });
  it('the Path of Building check compares hit chance, and both DPS count misses', () => {
    const on = view(100);
    const stats = { AverageHit: 3508, Speed: 0.88, TotalDPS: 2400, CritChance: 11.3, CritMultiplier: 2, HitChance: 80 };
    const ck = pobCheck({ o: { ...OFFENCE, stats } as Offence, set: SET, name: use.name, r: on.result, crit: on.crit, hit: on.hit?.chance, missing: [], level: 80 });
    expect(ck.rows.find((r) => r.label === 'Hit chance')!.app).toBe('98%');
    expect(ck.rows[2].pob).toBe('2,400.0');
  });
});
