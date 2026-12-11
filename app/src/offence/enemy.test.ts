// DX2: enemy presets by patch, the boss curse maths, the curse level cap, and PoB's enemy options read from the import.
import { describe, expect, it } from 'vitest';
import rulesRaw from '../../../data/gems/dmg-rules.json?raw';
import { GEM_FILES, loadGemSet } from './gemLoader';
import { buildEnemy, checkDmgRules, choiceFrom, curseApplies, damageTaken, parseDmgRules, resistOf } from './enemy';
import type { Assumptions } from './useModel';
import { cleanOffence, findOffence } from './skills';

const set = (patch: string | null = '0.5.5.10') => parseDmgRules(rulesRaw, patch).set!;
const TABLES = { monsterArmour: Array.from({ length: 100 }, (_, i) => i + 1), monsterEvasion: Array.from({ length: 100 }, (_, i) => 2 * (i + 1)) };
const EW = { res: -53, cap: 72 }; // Elemental Weakness at gem level 14, from the gem data (a later level has no cap: 0)
const CONFIG = '<Config activeConfigSet="2"><ConfigSet id="1"><Input name="enemyIsBoss" string="Boss"/></ConfigSet><ConfigSet id="2"><Input name="enemyIsBoss" string="Uber"/><Input name="enemyLevel" number="84"/>'
  + '<Input name="multiplierWarcryPower" number="10"/><Input name="enemyFireResist" number="40"/><Input name="enemyColdResist" string="9"/></ConfigSet></Config>';

describe('DX2 enemy model', () => {
  it('has presets as rules by patch, and refuses a broken file', () => {
    expect(checkDmgRules(JSON.parse(rulesRaw))).toEqual([]);
    expect(set().enemies.map((r) => r.id)).toEqual(['normal', 'rare', 'boss', 'pinnacle', 'uber']);
    const j = JSON.parse(rulesRaw);
    j.enemy[3].patchTo = '1.0.0';
    j.enemy.push({ ...j.enemy[3], patchFrom: '1.0.0', patchTo: null, eleRes: 40 });
    const text = JSON.stringify(j);
    const pin = (p: string) => parseDmgRules(text, p).set!.enemies.filter((r) => r.id === 'pinnacle').map((r) => r.eleRes);
    expect([pin('0.5.5.10'), pin('1.0.0'), parseDmgRules(text, '1.0.0').set?.enemies.length]).toEqual([[50], [40], 5]);
    expect(checkDmgRules({ ...j, enemy: [...j.enemy, { ...j.enemy[3] }] })[0]).toContain('used twice');
    expect(parseDmgRules('nope', null).error).toBe('gems/dmg-rules.json is not valid JSON');
  });
  it('builds the enemy: a pinnacle boss by default (level 82 at least, +50% elements, power 20), a normal pack at your level, and your own overrides', () => {
    const boss = buildEnemy(set(), undefined, 70, TABLES)!;
    expect([boss.preset, boss.level, boss.res, boss.power, boss.curseEffect, boss.armour, boss.evasion]).toEqual(['pinnacle', 82, { fire: 50, cold: 50, lightning: 50, chaos: 0 }, 20, 0.5, 123, 205]);
    expect(buildEnemy(set(), undefined, 90)!.level).toBe(85);
    const pack = buildEnemy(set(), { preset: 'normal' }, 70, TABLES)!;
    expect([pack.level, pack.res.fire, pack.power, pack.curseEffect, pack.armour]).toEqual([70, 0, 1, 1, 70]);
    const mine = buildEnemy(set(), { preset: 'rare', level: 60, power: 7, res: { fire: 40 } }, 70)!;
    expect([mine.level, mine.res.fire, mine.res.cold, mine.power, mine.armour]).toEqual([60, 40, 0, 7, null]);
    expect([buildEnemy(set(), { preset: 'nope' }, 70)?.preset, buildEnemy(null, undefined, 70)]).toEqual(['pinnacle', null]);
  });
  it('Elemental Weakness: a boss takes 1.53 times the fire damage, the level cap stops a low gem, and physical is untouched', () => {
    const boss = buildEnemy(set(), { preset: 'pinnacle' }, 70)!;
    expect(resistOf(boss, 'fire', -53)).toBeCloseTo(23.5, 6);
    expect(damageTaken(boss, 'fire', -53) / damageTaken(boss, 'fire')).toBeCloseTo(1.53, 6);
    expect([curseApplies(boss, EW.cap), curseApplies(boss, 0), curseApplies(buildEnemy(set(), { preset: 'boss' }, 70)!, EW.cap)]).toEqual([false, true, true]);
    expect(damageTaken(boss, 'physical', -53)).toBe(1);
    expect(damageTaken(buildEnemy(set(), { preset: 'uber' }, 70)!, 'cold')).toBeCloseTo(0.15, 6);
  });
  it('reads the Configuration tab of the active set from the import and keeps it when saved', () => {
    const o = findOffence(`<PathOfBuilding2>${CONFIG}</PathOfBuilding2>`);
    expect(o.enemy).toEqual({ boss: 'Uber', level: 84, power: 10, res: { fire: 40 } });
    expect(choiceFrom(set(), o.enemy)).toEqual({ preset: 'uber', level: 84, power: 10, res: { fire: 40 } });
    expect([findOffence('<PathOfBuilding2></PathOfBuilding2>').enemy, choiceFrom(set(), { boss: 'Elder' })?.preset, choiceFrom(set(), undefined)]).toEqual([undefined, 'pinnacle', undefined]);
    expect(cleanOffence({ groups: [], enemy: o.enemy })?.enemy).toEqual(o.enemy);
    expect(cleanOffence({ groups: [], enemy: { boss: 5, level: 'x', res: { fire: 'y', cold: 20 } } })?.enemy).toEqual({ res: { cold: 20 } });
    const a: Assumptions = { pack: 3, allProjectilesHit: false, enemy: choiceFrom(set(), o.enemy) };
    expect(buildEnemy(set(), a.enemy, 70)).toMatchObject({ preset: 'uber', level: 84, power: 10 });
  });
  it('is loaded with the gem files from our own site, and a missing or bad file only adds a message', async () => {
    const get = (over: Record<string, string> = {}) => async (u: string) => { const t = u.replace(/\?ts=\d+$/, ''); return { ok: true, status: 200, text: async () => (t in over ? over[t] : t === GEM_FILES.dmg ? rulesRaw : '') }; };
    const ok = await loadGemSet(get(), () => 1);
    expect([ok.errors, ok.dmg?.enemies.length, ok.dmg?.defaultEnemy]).toEqual([[], 5, 'pinnacle']);
    const bad = await loadGemSet(get({ [GEM_FILES.dmg]: '{"schema":2}' }), () => 1);
    expect([bad.dmg, bad.errors]).toEqual([null, ['gems/dmg-rules.json was not used: schema must be 1']]);
  });
});
