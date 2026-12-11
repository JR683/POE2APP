// MS1a: the main skill picker library: what is saved in this browser, which group is picked, the weapon set of the pick,
// the cards that follow it with no fall back, why a skill has no numbers, and the check state when the pick is not the main skill.
import { describe, expect, it } from 'vitest';
import type { GearItem } from '../gear';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import {
  MAIN_KEY,
  choicesOf,
  loadMainPick,
  notWorked,
  pickedOffence,
  resolvePick,
  saveMainPick,
  setOf,
} from './mainPick';
import { pobCheck } from './pobCheck';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const store = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const SEISMIC = { name: 'Seismic Cry', level: 11, source: null };
const HARB = {
  name: 'Harbinger of Madness',
  level: 18,
  supports: [],
  enabled: true,
  set1: false,
  set2: true,
  slot: null,
  source: 'Item:14:Sadist',
};
const WITH_ITEM = {
  ...OFFENCE,
  main: 1,
  stats: { TotalDPS: 0 },
  groups: [HARB, ...OFFENCE.groups],
} as unknown as Offence;
function gearOf(slot: string, name: string): GearItem {
  return {
    slot,
    name,
    base: 'Flanged Mace',
    rarity: 'UNIQUE',
    quality: 0,
    lines: [{ text: '10% increased Attack Speed', kind: 'other' }],
  } as unknown as GearItem;
}

describe('MS1: what is saved in this browser', () => {
  it('uses its own key, reads back what it saved and saves nothing as null', () => {
    const s = store();
    expect(MAIN_KEY).toBe('poe2app.mainSkill');
    saveMainPick(SEISMIC, s);
    expect(s.m.get('poe2app.mainSkill')).toBe('{"name":"Seismic Cry","level":11,"source":null}');
    expect(loadMainPick(s)).toEqual(SEISMIC);
    saveMainPick(null, s);
    expect(loadMainPick(s)).toBeNull();
  });
  it('reads bad text, a blocked store and no store as no pick, without an error', () => {
    const s = store();
    s.m.set(MAIN_KEY, '{nope');
    expect(loadMainPick(s)).toBeNull();
    s.m.set(MAIN_KEY, '{"level":3}');
    expect(loadMainPick(s)).toBeNull();
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(loadMainPick(blocked)).toBeNull();
    expect(() => saveMainPick(SEISMIC, blocked)).not.toThrow();
    expect(loadMainPick(null)).toBeNull();
  });
});

describe('MS1: which group is picked', () => {
  it('lists every group of the import with its level and marks the main skill of Path of Building', () => {
    const c = choicesOf(OFFENCE);
    expect(c.map((x) => x.name)).toEqual([
      'Forge Hammer',
      'Infernal Cry',
      'Seismic Cry',
      'Herald of Ice',
      'Herald of Ash',
      'Blasphemy',
    ]);
    expect(c[0].label).toBe('Forge Hammer (level 10, main in Path of Building)');
    expect(c[2].label).toBe('Seismic Cry (level 11)');
    expect(choicesOf(undefined)).toEqual([]);
  });
  it('finds the saved group, follows a changed level, and says when the import no longer has it', () => {
    expect(resolvePick(OFFENCE, SEISMIC)).toEqual({ index: 2, stale: null });
    expect(resolvePick(OFFENCE, { ...SEISMIC, level: 14 })).toEqual({ index: 2, stale: null });
    expect(resolvePick(OFFENCE, { name: 'Forge Hammer', level: 10, source: null })).toEqual({
      index: null,
      stale: null,
    });
    expect(resolvePick(OFFENCE, { name: 'Sunder', level: 5, source: null })).toEqual({
      index: null,
      stale: 'Sunder',
    });
    expect(resolvePick(OFFENCE, { ...SEISMIC, source: 'Item:1:X' })).toEqual({
      index: null,
      stale: 'Seismic Cry',
    });
    expect(resolvePick(OFFENCE, null)).toEqual({ index: null, stale: null });
    expect(resolvePick(undefined, SEISMIC)).toEqual({ index: null, stale: null });
  });
  it('tells two groups with the same name apart by level', () => {
    const two = { ...OFFENCE, groups: [...OFFENCE.groups, { ...OFFENCE.groups[2], level: 5 }] } as Offence;
    expect(resolvePick(two, { ...SEISMIC, level: 5 }).index).toBe(6);
    expect(resolvePick(two, SEISMIC).index).toBe(2);
  });
});

describe('MS1: the import as the cards read it, and the weapon set', () => {
  it('moves main to the picked group and keeps Path of Building main in pobMain', () => {
    const p = pickedOffence(OFFENCE, 2);
    expect([p.main, p.pobMain, p.weaponSet]).toEqual([3, 1, 2]);
    expect(p.stats).toBe(OFFENCE.stats);
    expect(pickedOffence(OFFENCE, null)).toBe(OFFENCE);
    expect(OFFENCE.pobMain).toBeUndefined();
  });
  it('a group switched on in the other weapon set takes that set and the weapon worn there', () => {
    const one = { ...OFFENCE.groups[2], set1: true, set2: false };
    const o = { ...OFFENCE, groups: [OFFENCE.groups[0], OFFENCE.groups[1], one] } as unknown as Offence;
    expect(setOf(o, one as never)).toBe(1);
    expect(setOf(o, OFFENCE.groups[0])).toBe(2);
    const p = pickedOffence(o, 2, [gearOf('Weapon 1', 'First Mace'), gearOf('Weapon 1 Swap', 'Second Mace')]);
    expect([p.weaponSet, p.weapon?.name]).toEqual([1, 'First Mace']);
    expect(pickedOffence(o, 2, []).weapon).toBeNull();
  });
});

describe('MS1: the cards follow the pick, with no fall back to another skill', () => {
  it('without a pick, an item skill with no DPS falls back to the first damage skill, as before', () => {
    const d = damageUse(WITH_ITEM, SET);
    expect(d.use.name).toBe('Forge Hammer');
    expect(d.why).toContain('Showing Forge Hammer');
  });
  it('with a pick, the picked skill is the one worked out, and the note names the Show skill picker', () => {
    const d = damageUse(pickedOffence(WITH_ITEM, 2), SET);
    expect(d.use.name).toBe('Infernal Cry');
    expect(d.why).toBe('Showing Infernal Cry: the skill picked in Show skill on the Main skill card.');
  });
  it('says why a skill has no numbers, and nothing for a weapon attack that works', () => {
    const at = (i: number) => pickedOffence(WITH_ITEM, i);
    expect(notWorked(at(3), SET, SKILL_DATA, WS, 'One Hand Mace')).toContain('it is a warcry');
    expect(notWorked(at(5), SET, SKILL_DATA, WS, 'One Hand Mace')).toContain('it is a herald');
    expect(notWorked(at(1), SET, SKILL_DATA, WS, 'One Hand Mace')).toBeNull();
    expect(notWorked(at(0), SET, SKILL_DATA, WS, 'One Hand Mace')).toContain('skill data has no entry');
    expect(notWorked(at(1), SET, SKILL_DATA, WS, 'Bow')).toBe(
      'it needs One Hand Mace, and the weapon in its set is Bow.',
    );
    expect(notWorked(at(1), SET, SKILL_DATA, null, 'One Hand Mace')).toBe(
      "the weapon's numbers are not worked out.",
    );
    expect(notWorked(at(1), null, SKILL_DATA, WS, 'One Hand Mace')).toContain('gem data is not loaded');
  });
});

describe('MS1: the check against Path of Building when the pick is not its main skill', () => {
  const b = makeBasis({
    o: OFFENCE,
    set: SET,
    pool: POOL,
    pick: { enemy: 'boss', ticks: [] },
    level: 80,
    armourK: 10,
    weapon: WS?.damage,
  });
  const r = attackView(
    damageUse(OFFENCE, SET).use,
    b,
    { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace' },
    'one',
  )!.result;
  const stats = { AverageHit: 3508, Speed: 0.88, TotalDPS: 3092 };
  function run(o: Offence) {
    return pobCheck({
      o,
      set: SET,
      name: 'Forge Hammer',
      r,
      missing: [],
      level: 80,
      armourK: 10,
      picker: true,
    });
  }
  it('says different main skill, with both skills named, and never claims a match or saves one', () => {
    const o = { ...OFFENCE, stats, main: 1, pobMain: 2 } as Offence;
    const v = run(o);
    expect([v.state, v.label, v.match, v.save]).toEqual(['picked', 'DIFFERENT MAIN SKILL', false, null]);
    expect(v.text).toBe(
      "You picked Forge Hammer here, but Path of Building's numbers are for Infernal Cry, the main skill there. To check Forge Hammer against Path of Building, make it the main skill there and import again. Or pick Infernal Cry in Show skill.",
    );
    expect(v.appHead).toBe('This app (Forge Hammer)');
    expect(v.pobHead).toBe('Path of Building (Infernal Cry)');
    expect(v.rows.map((x) => x.fx.text)).toEqual([
      'different main skill',
      'different main skill',
      'different main skill',
    ]);
    expect(v.rows[0].pob).toBe('3,508.0');
  });
  it('keeps the old cannot compare state when nothing is picked', () => {
    const v = run({ ...OFFENCE, stats, main: 2 } as Offence);
    expect([v.state, v.label]).toEqual(['cannot', 'CANNOT COMPARE YET']);
    expect(v.rows[0].fx.text).toBe('not the same skill');
  });
});
