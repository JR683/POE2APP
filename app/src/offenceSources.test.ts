// O7b2: the "Where the damage comes from" card on the Offence tab (one card: O7-B's split bar, then O7-A's sources table).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import css from './styles.css?raw';
import cardSrc from './offence/SourcesCard.tsx?raw';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import { OffenceBody } from './OffenceView';
import SourcesCard from './offence/SourcesCard';
import { C, INF, MODS, SET, TREE } from './offence/sources.fixture';
import { NOT_WORKED_OUT_LIST } from './offence/view';

const one = loadPack(JSON.parse(raw10));
const packs: PackSet = { packs: [{ id: one.id, file: `${one.id}.json`, label: '1.0 (current)', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const game = { bases: [], index: null, skills: null, gems: SET, tree: TREE, mods: MODS };
const tab = (character: object) => renderToStaticMarkup(createElement(OffenceBody, { character, set: packs, game }));

describe('sources card on the Offence tab (O7b2)', () => {
  it('draws one card under the supports card', () => {
    const h = tab(C);
    const want = ['Where the damage comes from', 'Passive tree +32%', 'More / less'];
    for (const t of [...want, 'Conditions are off by default']) expect(h).toContain(t);
    expect(h).not.toContain('Not understood yet'); // H1-2: the Herald line is counted now
    expect(h).toContain('type="checkbox"');
    expect(h.indexOf('Ice Nova worked out here')).toBeLessThan(h.indexOf('Where the damage comes from'));
    expect(h.indexOf('Where the damage comes from')).toBeLessThan(h.indexOf('Not worked out yet'));
  });
  it('asks an old import to import again', () => {
    expect(tab({ offence: C.offence })).toContain('import it again on the Stats');
  });
  it('shows a tick that is on, has its styles and plain JSX', () => {
    const p = renderToStaticMarkup(createElement(SourcesCard, { character: C, set: SET, tree: TREE, table: MODS, initialTicks: [INF] }));
    expect(p).toContain('checked=""');
    expect(p).toContain('<b class="src-hit">231.2</b>');
    for (const c of ['.def .src-bar', '.def .src-leg', '.def .src-cond', '.def .src-unk']) expect(css).toContain(c);
    const bad = cardSrc.split('\n').filter((l) => l.includes('//') && !l.trimStart().startsWith('//'));
    expect(bad).toEqual([]);
  });
  it('keeps the not worked out list up to date', () => {
    expect(NOT_WORKED_OUT_LIST.join(' ')).toContain('passive tree and gear for weapon attacks');
  });
});
