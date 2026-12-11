// HIT3: critical hits on a weapon attack (Forge Hammer on Sadist's Mercy, 5% + 5.48% = 10.48%), the rule in both packs, the check rows.
import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import tableRaw from '../../../data/gems/mod-lines.json?raw';
import plannerSrc from '../BuildPlanner.tsx?raw';
import planSrc from './planSkillsView.ts?raw';
import { loadPack, rule } from '../defence/pack';
import type { GearItem } from '../gear';
import { classifyLine, parseModTable } from '../modLinesLib';
import { attackView } from './attackView';
import { critBonusOf, critOf } from './crit';
import { makeBasis } from './enemyPick';
import { buildModPool } from './modPool';
import { attackMissing, pobCheck } from './pobCheck';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import { OFFENCE, PACK, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const TABLE = parseModTable(JSON.parse(tableRaw))!;
const CC = '21% increased Critical Hit Chance';
const gear = (l: string[]) => [
  { slot: 'Amulet', name: 'T', lines: l.map((text) => ({ text, kind: 'explicit' })) },
];
const use = damageUse(OFFENCE, SET).use;
const view = (lines: string[], critBonus?: number) => {
  const more = buildModPool(
    { gear: gear(lines) as unknown as GearItem[], offence: { weaponSet: 1 } },
    null,
    TABLE,
  ).lines;
  const pool = { ...POOL, lines: [...POOL.lines, ...more] };
  const b = makeBasis({
    o: OFFENCE,
    set: SET,
    pool,
    pick: { enemy: 'boss', ticks: [] },
    level: 80,
    weapon: WS?.damage,
  });
  return attackView(use, b, { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace', critBonus }, 'one')!;
};

describe('HIT3: critical hits', () => {
  it('chance and bonus the way Path of Building works them out', () => {
    const c = critOf(10.48, 21, 100, 0);
    expect([c.chance, c.bonus, Number(c.effect.toFixed(4))]).toEqual([12.68, 100, 1.1268]);
    expect(critOf(60, 100, 100, 0).chance).toBe(100);
    expect(critOf(10, 0, 100, 50).effect).toBeCloseTo(1.15, 9);
    expect(critOf(10.48, 21, 100, 0, true).effect).toBe(1);
  });
  it('the base bonus comes from the rules for the patch', () => {
    expect([critBonusOf(PACK), critBonusOf(loadPack(JSON.parse(raw05))), critBonusOf(null)]).toEqual([
      100,
      100,
      undefined,
    ]);
    const j = JSON.parse(raw10);
    j.rules.find((r: { id: string }) => r.id === 'crit.base_bonus').params.bonusPct = 150;
    expect(critBonusOf(loadPack(j))).toBe(150);
    expect(rule(PACK, 'crit.base_bonus').confidence).toBe('confirmed');
  });
  it('crit lines are counted; the weapon line stays on the weapon card', () => {
    const k = (s: string, w = false) => {
      const r = classifyLine(s, TABLE, w);
      return [r.status, r.mod?.kind, r.mod?.value];
    };
    expect(k(CC)).toEqual(['counted', 'crit', 21]);
    expect(k('30% increased Critical Damage Bonus')).toEqual(['counted', 'critBonus', 30]);
    expect(k('10% increased Critical Hit Chance for Attacks')).toEqual(['counted', 'crit', 10]);
    expect(k('+5.48% to Critical Hit Chance', true)[0]).toBe('other');
  });
  it('the damage card counts them: a Critical hits row, the hit tile and the maths', () => {
    const off = view([CC]);
    const on = view([CC], 100);
    expect([
      off.crit,
      off.notCounted.includes('critical hits'),
      on.notCounted.includes('critical hits'),
    ]).toEqual([null, true, false]);
    const row = on.rows.find((r) => r.gem === 'Critical hits')!;
    expect(row.sub).toBe('weapon 10.48%, tree and gear +21% increased');
    expect(row.fx.map((f) => f.text)).toEqual(['12.68% chance', '+100% bonus damage', 'average ×1.127']);
    const tree = (v: typeof on) => v.rows.find((r) => r.gem === 'Passive tree and gear')!.hit;
    expect(tree(on)).toBe(tree(off));
    expect(on.result.perHit).toBeCloseTo(off.result.perHit * 1.1268, 6);
    expect(on.tiles[0].sub.startsWith('with 12.68% crits')).toBe(true);
    expect(on.maths).toContain(
      'critical hits: 10.48% × (1 + 21%) = 12.68%; average × (1 + 12.68% × 100%) = 1.1268',
    );
    const big = view([CC, '50% increased Critical Damage Bonus'], 100);
    expect(big.crit!.bonus).toBe(150);
    expect(big.result.perHit).toBeCloseTo(off.result.perHit * (1 + 0.1268 * 1.5), 6);
  });
  it('the check gets crit and hit chance rows and divides Path of Building DPS by its hit chance', () => {
    const v = view([CC], 100);
    const stats = {
      AverageHit: 3508,
      Speed: 0.88,
      TotalDPS: 2400,
      CritChance: 11.3,
      CritMultiplier: 2,
      HitChance: 80,
    };
    const ck = pobCheck({
      o: { ...OFFENCE, stats } as Offence,
      set: SET,
      name: use.name,
      r: v.result,
      crit: v.crit,
      missing: [],
      level: 80,
    });
    expect(ck.rows.slice(3).map((r) => [r.label, r.app, r.pob, r.fx.text])).toEqual([
      ['Critical hit chance', '12.68%', '11.30%', 'differs'],
      ['Critical bonus damage', '+100%', '+100%', 'same'],
      ['Hit chance', '100% (every hit lands)', '80%', 'its DPS is divided by it'],
    ]);
    expect(ck.rows[2].pob).toBe('3,000.0');
    expect([attackMissing(['Crater'], true), attackMissing([], true)]).toEqual([
      ['supports on weapon attacks (Crater)'],
      [],
    ]);
  });
  it('the Build Planner reads the weapon class and counts the tree and gear attack speed', () => {
    expect(plannerSrc).toContain('weaponClass: cls');
    expect(planSrc).toContain('speedMod(sp, 1)');
  });
});
