import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from './defence/pack';
import { buildDefenceView, defaultInput } from './defence/view';
import type { CharacterLike, DefenceView } from './defence/view';
import { DEFAULT_DEFENCE, barPct, cleanDefence, curveScale, levelOptions, loadDefence, num, parseAccuracy, pct, saveDefence, signedPct, sliderMax, stackWidths, tidy } from './defenceUi';
import css from './styles.css?raw';

const pack = loadPack(JSON.parse(raw10));
const ch = rolow as unknown as CharacterLike;
const r = buildDefenceView(ch, pack, defaultInput(ch, pack));
if (!r.ok) throw new Error(r.reason);
const v: DefenceView = r.view;
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, s: string) => void m.set(k, s), m };
};

describe('D3b defence helpers and styles', () => {
  it('writes numbers, percents and signed gaps the same way everywhere', () => {
    expect([num(4724.9), num(1234.567, 1), num(null), num(Number.NaN)]).toEqual(['4,725', '1,234.6', '--', '--']);
    expect([tidy('Energy Shield lost 337.9214439777501'), tidy('64.24% less'), tidy('12345.6789 left')]).toEqual(['Energy Shield lost 338', '64.24% less', '12,346 left']);
    expect([pct(12.345), pct(90, 0), pct(undefined), signedPct(0.02), signedPct(-11.4), signedPct(null)]).toEqual(['12.3%', '90%', '--', '+0%', '-11%', '']);
  });
  it('sizes bars and the pool stack, never below 0 or above 100', () => {
    expect(stackWidths([1, 3, 0, -5])).toEqual([25, 75, 0, 0]);
    expect(stackWidths([0, 0])).toEqual([0, 0]);
    expect([barPct(50, 200), barPct(300, 100), barPct(-4, 100), barPct(5, 0)]).toEqual([25, 100, 0, 0]);
    expect([sliderMax(0), sliderMax(3476), sliderMax(250)]).toEqual([1000, 14000, 1000]);
  });
  it('draws the Armour curve on a log scale inside the box', () => {
    const s = curveScale(v.armour.curve);
    expect(s.points.split(' ')).toHaveLength(v.armour.curve.length);
    expect(s.xOf(v.armour.curve[0].size)).toBeCloseTo(30, 5);
    expect(s.xOf(v.armour.curve[v.armour.curve.length - 1].size)).toBeCloseTo(300, 5);
    expect([s.yOf(100), s.yOf(0), s.yOf(150)]).toEqual([10, 90, 10]);
    expect(s.ticks.length).toBeGreaterThan(0);
  });
  it('lists monster levels and reads a typed accuracy', () => {
    const lv = levelOptions(1, 85);
    expect([lv.length, lv[0], lv[84]]).toEqual([85, 1, 85]);
    expect(levelOptions(null, 85)).toEqual([]);
    expect(['', ' 2,114 ', '0', 'abc', '-5', '1.5', '2000000'].map(parseAccuracy)).toEqual([null, 2114, 0, null, null, null, null]);
  });
  it('remembers the tab, rules pack and inputs, and cleans anything odd', () => {
    const st = memory();
    expect(loadDefence(st)).toEqual(DEFAULT_DEFENCE);
    expect(saveDefence({ tab: 'defence', packId: 'poe2-0.5-ea', type: 'cold', size: 2000, level: 70, accuracy: 1500 }, st)).toBe(true);
    expect(loadDefence(st)).toEqual({ tab: 'defence', packId: 'poe2-0.5-ea', type: 'cold', size: 2000, level: 70, accuracy: 1500 });
    expect(cleanDefence({ tab: 'x', packId: '../evil', type: 'holy', size: -1, level: 1e9, accuracy: 'a' })).toEqual(DEFAULT_DEFENCE);
    st.m.set('poe2app.defence', '{broken');
    expect(loadDefence(st)).toEqual(DEFAULT_DEFENCE);
    expect(loadDefence(null)).toEqual(DEFAULT_DEFENCE);
  });
  it('keeps the D3b styles inside .def, with no images or web fonts', () => {
    const block = css.slice(css.indexOf('/* D3b Defence tab'));
    expect(block.length).toBeGreaterThan(1000);
    for (const s of ['.def .tiles', '.def .cf-unverified', '.def .cf-derived', '.subtabs button.on', '.def .mx td[data-l]::before']) expect(block).toContain(s);
    expect(block).not.toMatch(/url\(/);
  });
});
