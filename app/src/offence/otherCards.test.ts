// DX4d: the two new cards drawn, the wiring into the Offence tab and the Build Planner, and plain JSX with its styles.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from '../styles.css?raw';
import offenceSrc from '../OffenceView.tsx?raw';
import plannerSrc from '../BuildPlanner.tsx?raw';
import cardsSrc from './OtherCards.tsx?raw';
import OtherPanel from './OtherCards';
import { NOT_WORKED_OUT_LIST } from './view';
import { OFFENCE, PACK, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const props = {
  offence: OFFENCE,
  set: SET,
  pool: POOL,
  ws: WS,
  cls: 'One Hand Mace',
  skills: SKILL_DATA,
  level: 80,
  pack: PACK,
};
const html = (more: object = {}) => renderToStaticMarkup(createElement(OtherPanel, { ...props, ...more }));

describe('DX4d: the damage card and the Your other skills card', () => {
  it('draw the enemy buttons, the ledger, the tiles and the other skills', () => {
    const h = html({ initialPick: { enemy: 'boss', ticks: [] } });
    for (const t of [
      'Forge Hammer worked out here',
      'Normal pack',
      'Pinnacle boss',
      'Average hit before your other skills',
    ])
      expect(h).toContain(t);
    for (const t of ['1,381.0', '172.6', 'Against this boss', '1,280.5', 'Critical hits', 'Show the maths'])
      expect(h).toContain(t);
    for (const t of [
      'Your other skills',
      'Combust',
      'Seismic Cry',
      'Herald of Ice',
      'Curses on the enemy',
      'Fragility not worked out yet',
    ])
      expect(h).toContain(t);
    expect(h).toContain('Path of Building does not count this');
    expect(h).toContain('heavy-stunned');
  });
  it('the pack button and the tick come from the saved pick and scenario', () => {
    const h = html({
      initialPick: { enemy: 'rare', ticks: ['enemy is heavy-stunned'] },
      initialScenario: 'pack',
    });
    expect(h).toContain('pack of 3');
    expect(h).toContain('counted as another full hit');
  });
  it('draw nothing without a character, and only the other skills card for a spell', () => {
    expect(html({ offence: undefined })).toBe('');
    const h = html({
      offence: { ...OFFENCE, main: 2 },
      cls: null,
      initialPick: { enemy: 'boss', ticks: [] },
    });
    expect(h).not.toContain('worked out here');
  });
});

describe('DX4d: wiring, plain JSX and styles', () => {
  it('the Offence tab and the Build Planner use the new views', () => {
    expect(offenceSrc).toContain('<OtherPanel');
    expect(offenceSrc).toContain('loadTables()');
    expect(plannerSrc).toContain('loadPick()');
    expect(plannerSrc).toContain('planSkillsView(plan.skills, character?.offence, game, extra)');
  });
  it('OtherCards.tsx has no plain // inside JSX and no line ending with =>', () => {
    const lines = cardsSrc.split(String.fromCharCode(10));
    const plain = lines.filter((l) => l.includes('//') && !l.trimStart().startsWith('//'));
    expect(plain).toEqual([]);
    expect(lines.filter((l) => l.trimEnd().endsWith('=>'))).toEqual([]);
  });
  it('has its styles, and the not-worked-out list no longer says enemies are missing', () => {
    for (const c of ['.def .dx-kind {', '.def .dx-enemy {', '.def .dx-pob {', '.def .dx-stack thead'])
      expect(css).toContain(c);
    const text = NOT_WORKED_OUT_LIST.join(' | ');
    expect(text).not.toContain('Enemy resistances and armour against your hits');
    expect(text).toContain('Minions are not covered yet');
    expect(text).toContain('passive tree and gear for weapon attacks');
  });
});
