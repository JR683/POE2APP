import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NoticeBody } from './GameDataNotice';
import { guardReason, parseGameIndex, trimBases } from './gameDataLib';

const base = (name: string, extra: Record<string, unknown> = {}) => ({ domain: 'item', release_state: 'released', name, item_class: 'Rings', ...extra });
const idx = (extra: object = {}) => parseGameIndex(JSON.stringify({ schema: 1, source: 's', fetchedAt: 't', dataPatch: '0.5.5.10', currentPatch: '1.0.0', currentPatchCheckedAt: 't', counts: { bases: 1837, uniqueOnly: 9 }, errors: [], ...extra }));
const html = (extra: object = {}) => renderToStaticMarkup(createElement(NoticeBody, { index: idx(extra) }));

describe('LAUNCH-2a game-data guard', () => {
  it('keeps bases that exist only on uniques', () => {
    const items = trimBases({ a: base('Golden Hoop', { release_state: 'unique_only' }), b: base('Iron Ring'), c: base('Old', { release_state: 'legacy' }) });
    expect(items.map((i) => [i.name, i.uniqueOnly === true])).toEqual([['Golden Hoop', true], ['Iron Ring', false]]);
  });
  it('refuses an export with more than 20% fewer bases or an older patch', () => {
    const saved = { patch: '0.5.5.10', bases: 1837 };
    expect(guardReason(saved, { patch: '1.0.0', bases: 1201 })).toBe('35% fewer bases');
    expect(guardReason(saved, { patch: '0.5.4', bases: 1837 })).toBe('older patch 0.5.4');
    expect(guardReason(saved, { patch: '1.0.0', bases: 1500 })).toBeNull();
    expect(guardReason(null, { patch: '1.0.0', bases: 3 })).toBeNull();
  });
  it('reads the guard and shows it in amber, and explains older data', () => {
    expect(idx({ guard: { patch: '1.0.0', bases: 1201 } })?.guard).toEqual({ patch: '1.0.0', bases: 1201 });
    expect(idx()?.guard).toBeNull();
    const g = html({ guard: { patch: '1.0.0', bases: 1201 } });
    expect(g).toContain('kept at the last good copy');
    expect(g).toContain('1,201 item bases, 35% fewer');
    expect(g).toContain('game-guard');
    const older = html();
    expect(older).toContain('has not published it yet');
    expect(older).toContain('9 only on uniques');
  });
});
