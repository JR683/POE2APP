import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import file from '../../data/patch/reworked-uniques.json?raw';
import sw from '../vite-plugin-release.ts?raw';
import { ReworkedBody } from './ReworkedNote';
import { parseReworked, reworkedHit, reworkedText } from './reworkedLib';

const list = parseReworked(file);

describe('LAUNCH-2b reworked uniques', () => {
  it('ships the list with its patch and source: 48 names, 4 renames', () => {
    expect(list).not.toBeNull();
    expect([list!.names.length, Object.keys(list!.renamed).length]).toEqual([48, 4]);
    expect(list!.patch).toMatch(/^\d+\.\d+\.\d+$/);
    expect(list!.source).not.toBe('');
    for (const old of Object.keys(list!.renamed)) expect(list!.names).toContain(old);
  });
  it('matches the old name, the new name and a plain reworked unique, and nothing else', () => {
    const p = list!.patch;
    expect(reworkedHit(list, "Aerisvane's Wings")).toEqual({ patch: p, oldName: null, newName: 'Pledge of Absolution' });
    expect(reworkedHit(list, 'Pledge of Absolution')).toEqual({ patch: p, oldName: "Aerisvane's Wings", newName: null });
    expect(reworkedHit(list, 'Ashrend')).toEqual({ patch: p, oldName: null, newName: null });
    expect(reworkedHit(list, 'Headhunter')).toBeNull();
    expect(reworkedHit(null, 'Ashrend')).toBeNull();
    expect(parseReworked('not json')).toBeNull();
    expect(parseReworked('{"patch":1}')).toBeNull();
  });
  it('says what changed, and shows it as an amber note', () => {
    const t = reworkedText({ patch: '1.0.0', oldName: "Aerisvane's Wings", newName: null });
    expect(t.lead).toBe('Reworked and renamed in patch 1.0.0.');
    expect(t.rest).toContain('check your copy on the trade site');
    expect(reworkedText({ patch: '1.0.0', oldName: null, newName: null }).lead).toBe('Reworked in patch 1.0.0.');
    const html = renderToStaticMarkup(createElement(ReworkedBody, { hit: { patch: '1.0.0', oldName: null, newName: 'Molten Tenet' } }));
    expect(html).toContain('class="item-note"');
    expect(html).toContain('It is now called Molten Tenet.');
  });
  it('keeps the service worker away from /patch/', () => {
    expect(sw).toContain("url.pathname.includes('/patch/')");
  });
});
