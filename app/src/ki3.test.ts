// KI3: the hint for gems Path of Building left out: on the Character page (with a button to My skills & supports) and above the picker on Offence.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import shell from './AppShell.tsx?raw';
import CharacterView from './CharacterView';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import { GemHint } from './GemHint';
import { KNOWN_ISSUES } from './knownIssues';
import { gemHint } from './offence/gemHint';
import type { Offence } from './offence/skills';
import { C, MODS, SET, TREE } from './offence/sources.fixture';
import { OffenceBody } from './OffenceView';
import type { Character } from './pobImport';

const base = C.offence as unknown as Offence;
const ZERO = { TotalDPS: 0, CombinedDPS: 0, FullDPS: 0, Speed: 0 };
const withStats = (stats: Record<string, number>): Offence => ({ ...base, stats });
const one = loadPack(JSON.parse(raw10));
const packs: PackSet = { packs: [{ id: one.id, file: one.id + '.json', label: '1.0', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const char = (offence: Offence | undefined) => ({ schema: 1, source: 's', importedAt: 't', className: 'Duelist', ascendancy: '', level: 14, mainSkill: null, stats: { Life: 245 }, offence }) as unknown as Character;
const page = (offence: Offence | undefined, open?: () => void) => renderToStaticMarkup(createElement(CharacterView, { character: char(offence), onImport: () => undefined, onClear: () => undefined, onOpenSkills: open }));

describe('KI3 the hint text', () => {
  it('warns when Path of Building exported no skills or 0 DPS, and asks softly otherwise', () => {
    expect(gemHint(undefined)).toBeNull();
    const none = gemHint({ ...base, groups: [] })!;
    expect(none.level).toBe('warn');
    expect(none.text).toContain('Path of Building exported no skills for this build.');
    const zero = gemHint(withStats(ZERO))!;
    expect(zero.level).toBe('warn');
    expect(zero.text).toContain('Path of Building exported 0 DPS for Ice Nova.');
    expect(zero.text).toContain('brand new 1.0 skills');
    const ok = gemHint(withStats({ ...ZERO, TotalDPS: 5000 }))!;
    expect(ok.level).toBe('info');
    expect(ok.text.startsWith('Is a skill missing?')).toBe(true);
  });
  it('points to the box below on the Offence page and says nothing once a skill was picked in the app', () => {
    expect(gemHint(withStats(ZERO), true)!.text).toContain('in the box below.');
    expect(gemHint(withStats(ZERO), false)!.text).toContain('under My skills & supports.');
    const picked = { ...base, stats: ZERO, groups: [{ ...base.groups[0], source: 'manual' }] } as unknown as Offence;
    expect(gemHint(picked)).toBeNull();
  });
});

describe('KI3 where it shows', () => {
  it('has a button to My skills and supports on the Character page', () => {
    const h = page(withStats(ZERO), () => undefined);
    expect(h).toContain('Path of Building exported 0 DPS for Ice Nova.');
    expect(h).toContain('>Open My skills &amp; supports</button>');
    expect(page(undefined, () => undefined)).not.toContain('Open My skills');
    expect(renderToStaticMarkup(createElement(GemHint, { offence: withStats(ZERO), here: true, onOpen: () => undefined }))).not.toContain('<button');
    expect(shell).toContain("onOpenSkills={() => setActive('skills')}");
  });
  it('shows the hint above the skill picker on the Offence page', () => {
    const h = renderToStaticMarkup(createElement(OffenceBody, { character: { ...C, className: 'Duelist', offence: withStats(ZERO) }, set: packs, game: { bases: [], index: null, skills: null, gems: SET, tree: TREE, mods: MODS } as never, initialMain: null }));
    expect(h).toContain('Path of Building exported 0 DPS for Ice Nova.');
    expect(h).toContain('in the box below.');
    expect(h.indexOf('in the box below.')).toBeLessThan(h.indexOf('Find a skill gem'));
  });
  it('updates the known issue', () => {
    const k = KNOWN_ISSUES.find((x) => x.id === 'pob-gems')!;
    expect(k.text).toContain('the Character and Offence pages now say so');
    expect(k.workaround).toContain('the Character page has a button for it');
  });
});
