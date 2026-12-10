import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw05 from '../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import CharacterView from './CharacterView';
import Dashboard from './Dashboard';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import type { CharacterLike } from './defence/view';
import { DefenceBody, DefenceCardBody, inputFor, pickPack } from './DefenceView';
import { DEFAULT_DEFENCE } from './defenceUi';

const one = loadPack(JSON.parse(raw10));
const ea = loadPack(JSON.parse(raw05));
const set: PackSet = {
  packs: [
    { id: one.id, file: `${one.id}.json`, label: '1.0 (current)', isDefault: true, patch: one.patch, pack: one },
    { id: ea.id, file: `${ea.id}.json`, label: '0.5 early access', isDefault: false, patch: ea.patch, pack: ea },
  ],
  errors: [],
};
const ch = rolow as unknown as CharacterLike;
const body = (settings = DEFAULT_DEFENCE, character: CharacterLike | null = ch, packs: PackSet | null = set) =>
  renderToStaticMarkup(createElement(DefenceBody, { character, set: packs, settings, onChange: () => undefined }));

describe('D3b2 Defence tab', () => {
  it('starts at the character level and half its Life, and a typed accuracy wins', () => {
    const lp = pickPack(set, null)!;
    expect(lp.id).toBe(one.id);
    expect(pickPack(set, ea.id)!.id).toBe(ea.id);
    expect(pickPack(set, 'poe2-gone')!.id).toBe(one.id);
    expect(inputFor(ch, lp, DEFAULT_DEFENCE)).toEqual({ type: 'physical', size: 945, level: 80, accuracy: null });
    expect(inputFor(ch, lp, { ...DEFAULT_DEFENCE, level: 82, accuracy: 3000, size: 2000, type: 'fire' })).toEqual({ type: 'fire', size: 2000, level: 82, accuracy: 3000 });
  });
  it('shows the controls: both rules packs, five hit types, levels 1 to 85 and the Path of Building badge', () => {
    const h = body();
    for (const s of ['1.0 (current)', '0.5 early access', 'Physical', 'Chaos', 'Monster level', 'Monster accuracy', 'Derived from Path of Building', 'Biggest hit you survive', 'Bleed, Poison, Ignite', 'Not worked out yet']) expect(h).toContain(s);
    expect(h.match(/<option /g)).toHaveLength(85);
    expect(h).toContain('<option value="80" selected="">80</option>');
    expect(h).toContain('Type a number to override the monster level.');
    const typed = body({ ...DEFAULT_DEFENCE, level: 82, accuracy: 3000 });
    expect(typed).toContain('Typed 3,000 overrides the monster level.');
    expect(typed).toContain('Use level');
  });
  it('switches rules pack and says so', () => {
    expect(body({ ...DEFAULT_DEFENCE, packId: ea.id })).toContain(`Rules: 0.5 early access, patch ${ea.patch}`);
  });
  it('explains what is missing instead of showing numbers', () => {
    expect(body(DEFAULT_DEFENCE, null)).toContain('Import your character on the Stats &amp; import tab first.');
    expect(body(DEFAULT_DEFENCE, ch, null)).toContain('Loading the rule packs');
    expect(body(DEFAULT_DEFENCE, ch, { packs: [], errors: ['index.json: 404'] })).toContain('index.json: 404');
  });
  it('puts the Stats and Defence tabs on the Character page', () => {
    const h = renderToStaticMarkup(createElement(CharacterView, { character: null, onImport: () => undefined, onClear: () => undefined }));
    expect(h).toContain('Stats &amp; import');
    expect(h).toContain('role="tab"');
    expect(h.indexOf('Stats &amp; import')).toBeLessThan(h.indexOf('>Defence<'));
  });
  it('adds the Defence check card with five tiles to the Dashboard', () => {
    const empty = renderToStaticMarkup(createElement(Dashboard, { onNavigate: () => undefined }));
    expect(empty).toContain('Defence check');
    const card = renderToStaticMarkup(createElement(DefenceCardBody, { character: ch, set, onOpen: () => undefined }));
    expect(card.match(/class="tile[ "]/g)).toHaveLength(5);
    expect(card).toContain('Open Defence');
    expect(card).toContain('4,725');
  });
});
