import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NoticeBody } from './GameDataNotice';
import { comparePatch, loadGameIndex, parseCurrentPatch, parseExportVersion, parseGameIndex, patchStatus, trimBases } from './gameDataLib';

const base = (name: string, extra: Record<string, unknown> = {}) => ({
  domain: 'item', release_state: 'released', name, item_class: 'Gloves', drop_level: 11, tags: ['str_armour', 'default'],
  requirements: { level: 11, strength: 16, dexterity: 0, intelligence: 0 }, ...extra,
});
const RAW = {
  'Metadata/Items/A': base('Riveted Mitts'),
  'Metadata/Items/B': base('Iron Greaves', { item_class: 'Boots', drop_level: 3 }),
  'Metadata/Items/C': base('Old Base', { release_state: 'legacy' }),
  'Metadata/Items/D': base('Currency Thing', { domain: 'undefined' }),
  'Metadata/Items/E': base('Hidden', { item_class: 'HiddenItem' }),
  'Metadata/Items/F': base(''),
};

describe('trimming item bases', () => {
  it('keeps released equipment bases only and sorts them by class', () => {
    const items = trimBases(RAW);
    expect(items.map((i) => i.name)).toEqual(['Iron Greaves', 'Riveted Mitts']);
    expect(items[1]).toMatchObject({ id: 'Metadata/Items/A', itemClass: 'Gloves', dropLevel: 11, level: 11, str: 16, tags: ['str_armour'] });
    expect(trimBases(null)).toEqual([]);
  });
});

describe('patch numbers', () => {
  it('reads the export version and the live patch', () => {
    expect(parseExportVersion('0.5.5.10\n')).toBe('0.5.5.10');
    expect(parseExportVersion('latest')).toBeNull();
    expect(parseCurrentPatch({ games: { poe1: '3.30', poe2: '0.5.5.10' } })).toBe('0.5.5.10');
    expect(parseCurrentPatch({})).toBeNull();
  });

  it('compares patches by number, not by text', () => {
    expect(comparePatch('0.5.5.9', '0.5.5.10')).toBe(-1);
    expect(comparePatch('1.0.0', '0.9.9')).toBe(1);
    expect(comparePatch('0.5.5', '0.5.5.0')).toBe(0);
    expect([patchStatus('0.5.5.9', '0.5.5.10'), patchStatus('0.5.5.10', '0.5.5.10'), patchStatus('1.0.0', '0.5.5.10'), patchStatus(null, '1.0')]).toEqual(['older', 'current', 'newer', 'unknown']);
  });
});

describe('index file', () => {
  const index = { schema: 1, source: 'RePoE PoE2 export', fetchedAt: 't', dataPatch: '0.5.5.10', currentPatch: '1.0.0', currentPatchCheckedAt: 't', counts: { bases: 1800 }, errors: [] };

  it('reads a good index and the empty placeholder', async () => {
    expect(parseGameIndex(JSON.stringify(index))).toMatchObject({ dataPatch: '0.5.5.10', currentPatch: '1.0.0', counts: { bases: 1800 } });
    expect(parseGameIndex(JSON.stringify({ ...index, fetchedAt: null, dataPatch: null, currentPatch: null }))?.dataPatch).toBeNull();
    expect(parseGameIndex('junk')).toBeNull();
    expect((await loadGameIndex((async () => new Response(JSON.stringify(index))) as typeof fetch))?.dataPatch).toBe('0.5.5.10');
    expect(await loadGameIndex((async () => new Response('no', { status: 404 })) as typeof fetch)).toBeNull();
  });

  it('shows the older-than-current-patch notice', () => {
    const gi = parseGameIndex(JSON.stringify(index));
    const html = renderToStaticMarkup(createElement(NoticeBody, { index: gi }));
    expect(html).toContain('item data is older than the current patch');
    expect(html).toContain('game-older');
    const same = renderToStaticMarkup(createElement(NoticeBody, { index: parseGameIndex(JSON.stringify({ ...index, currentPatch: '0.5.5.10' })) }));
    expect(same).toContain('Up to date with the current patch.');
    expect(renderToStaticMarkup(createElement(NoticeBody, { index: null }))).toContain('not been imported yet');
  });
});
