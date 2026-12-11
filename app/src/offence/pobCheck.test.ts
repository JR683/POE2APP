// O8a: the check against Path of Building at the bottom of the main skill card, its states, its drawing and its wiring.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from '../styles.css?raw';
import offenceSrc from '../OffenceView.tsx?raw';
import cardsSrc from './OtherCards.tsx?raw';
import supSrc from './SupportsCard.tsx?raw';
import checkSrc from './PobCheckCard.tsx?raw';
import rulesSrc from '../../../data/gems/dmg-rules.json?raw';
import { parseDmgRules } from './enemy';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import { damageUse } from './skillMaths';
import { attackMissing, pobCheck, spellMissing } from './pobCheck';
import PobCheckPart from './PobCheckCard';
import type { Offence } from './skills';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const pick = { enemy: 'boss', ticks: [] };
const b = makeBasis({ o: OFFENCE, set: SET, pool: POOL, pick, level: 80, armourK: 10, weapon: WS?.damage });
const A = { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace' };
const r = attackView(damageUse(OFFENCE, SET).use, b, A, 'one')!.result;
const ENEMY = { boss: 'Pinnacle', level: 83 };
function off(stats: Record<string, number>, extra: Partial<Offence> = {}): Offence {
  return { ...OFFENCE, stats, ...extra } as Offence;
}
function run(o: Offence, missing: string[] = []) {
  return pobCheck({ o, set: SET, name: 'Forge Hammer', r, missing, level: 80, armourK: 10, picker: true });
}
const HARB = [{ ...OFFENCE.groups[0], name: 'Harbinger of Madness' }, ...OFFENCE.groups.slice(1)];

describe('O8a: the states of the check', () => {
  it('a different main skill in Path of Building: cannot compare yet, with both sets of numbers', () => {
    const v = run(off({ AverageHit: 1052.49, Speed: 0, TotalDPS: 0 }, { groups: HARB }), attackMissing([]));
    expect([v.state, v.label, v.match]).toEqual(['cannot', 'CANNOT COMPARE YET', false]);
    expect(v.text).toContain(
      "Path of Building's numbers are for Harbinger of Madness, the main skill there.",
    );
    expect(v.text).toContain(
      'To check Forge Hammer, make it the main skill in Path of Building and import again.',
    );
    expect([v.appHead, v.pobHead]).toEqual([
      'This app (Forge Hammer)',
      'Path of Building (Harbinger of Madness)',
    ]);
    expect(v.rows.map((x) => [x.label, x.app, x.pob, x.fx.text])).toEqual([
      ['Average hit', '1,250.0', '1,052.5', 'not the same skill'],
      ['Uses a second', '0.125', '0.000', 'not the same skill'],
      ['Hit DPS', '156.2', '0.0', 'not the same skill'],
    ]);
    expect(v.missing).toEqual([
      'increased and more damage from tree and gear on weapon attacks',
      'critical hits',
      "Path of Building's enemy: this import is from before 0.21.50, so its enemy settings were not read. Import again.",
    ]);
    expect(v.note).toContain('not the enemy picked above');
  });
  it('same skill but lines still not counted: the differences show, and no match is claimed', () => {
    const v = run(
      off({ AverageHit: 1098.5, Speed: 0.125, TotalDPS: 137.3 }, { enemy: ENEMY }),
      attackMissing(['Brutality']),
    );
    expect(v.state).toBe('cannot');
    expect(v.rows.map((x) => x.fx.text)).toEqual([
      'cannot compare yet',
      'cannot compare yet',
      'cannot compare yet',
    ]);
    expect(v.missing[0]).toBe('supports on weapon attacks (Brutality)');
  });
  it("every line counted and within 1% against Path of Building's own enemy: a match", () => {
    const v = run(off({ AverageHit: 1098.5, Speed: 0.125, TotalDPS: 137.3 }, { enemy: ENEMY }));
    expect([v.state, v.label, v.match]).toEqual(['match', 'WITHIN 1%', true]);
    expect(v.rows.map((x) => [x.app, x.diff, x.fx.text])).toEqual([
      ['1,098.5', '0.0%', 'within 1%'],
      ['0.125', '0.0%', 'within 1%'],
      ['137.3', '0.0%', 'within 1%'],
    ]);
    expect(v.text).toContain('level 83');
  });
  it('more than 1% apart: differs; and Path of Building giving 0 for the same skill', () => {
    const v = run(off({ AverageHit: 1000, Speed: 0.125, TotalDPS: 120 }, { enemy: ENEMY }));
    expect([v.state, v.rows[0].diff, v.rows[0].fx.text]).toEqual(['differ', '+9.8%', 'differs']);
    expect(run(off({ AverageHit: 0, Speed: 0, TotalDPS: 0 }, { enemy: ENEMY })).state).toBe('zero');
  });
  it('spells: the not-counted text becomes the list, without enemy resistances', () => {
    const t =
      'critical hits, passive tree and gear (see Where the damage comes from) \u00b7 enemy resistances';
    expect(spellMissing(t)).toEqual([
      'critical hits, passive tree and gear (see Where the damage comes from)',
    ]);
  });
  it('the 1% tolerance is a rule in dmg-rules.json', () => {
    expect(parseDmgRules(rulesSrc, '0.5.5.10').set?.tolerance).toBe(1);
    const two = rulesSrc.replace('"tolerancePct": 1,', '"tolerancePct": 2,');
    expect(parseDmgRules(two, '0.5.5.10').set?.tolerance).toBe(2);
  });
});

describe('O8a: drawn, wired and styled', () => {
  it('draws the state, the table, the list of what is missing and the note', () => {
    const v = run(off({ AverageHit: 1052.49, Speed: 0, TotalDPS: 0 }, { groups: HARB }), attackMissing([]));
    const html = renderToStaticMarkup(createElement(PobCheckPart, { v }));
    expect(html).toContain('Check against Path of Building');
    expect(html).toContain('<b>CANNOT COMPARE YET</b>');
    expect(html).toContain('Still to count before a match can be claimed:');
    expect(html).toContain('Path of Building (Harbinger of Madness)');
    expect(html).toContain('Numbers only: the share code is never kept.');
    const ok = run(off({ AverageHit: 1098.5, Speed: 0.125, TotalDPS: 137.3 }, { enemy: ENEMY }));
    expect(renderToStaticMarkup(createElement(PobCheckPart, { v: ok }))).toContain('o8-state ok');
  });
  it('sits at the bottom of both main skill cards, and is plain JSX with its styles', () => {
    expect(cardsSrc).toContain('<PobCheckPart v={check ?? null} />');
    expect(supSrc).toContain('<PobCheckPart v={ck} />');
    expect(offenceSrc).toContain('check={{ level: character.level');
    for (const c of ['.def .o8 {', '.def .o8-state {', '.def .o8-state.ok {', '.def .o8-list {'])
      expect(css).toContain(c);
    for (const s of [checkSrc]) {
      expect(s.split('\n').filter((l) => /^\s*\/\//.test(l) && l.includes('<')).length).toBe(0);
      expect(s.split('\n').some((l) => l.trimEnd().endsWith('=>'))).toBe(false);
    }
  });
});
