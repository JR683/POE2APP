import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BuildBannerBody } from './BuildBanner';
import { bannerText, buildVersion, lineText } from './buildVersionLib';
import { loadCharacter, parsePobXml, saveCharacter } from './pobImport';

const xml = (tree: string) => `<PathOfBuilding2><Build level="90" className="Witch" targetVersion="0_1"></Build>${tree}</PathOfBuilding2>`;
const show = (treeVersion: string | null | undefined, currentPatch: string | null, line = false) =>
  renderToStaticMarkup(createElement(BuildBannerBody, { treeVersion, currentPatch, line }));

describe('LAUNCH-2b build version', () => {
  it('compares major.minor of the tree version with the live patch', () => {
    expect(buildVersion('0_5', '1.0.0').state).toBe('older');
    expect(buildVersion('0_5', '0.5.5.10').state).toBe('same');
    expect(buildVersion('1_1', '1.0.0').state).toBe('newer');
    expect(buildVersion(null, '1.0.0').state).toBe('unsaved');
    expect(buildVersion(undefined, '1.0.0').state).toBe('unsaved');
    expect(buildVersion('0_5', null).state).toBe('unknown');
  });
  it('shows the amber bar only for an older build, and the grey line for the other states', () => {
    const older = buildVersion('0_5', '1.0.0');
    expect(bannerText(older)?.rest).toBe('It uses passive tree version 0_5 (game 0.5); the game is on patch 1.0.0. Stats and passives may be wrong. Export it again from a Path of Building 2 that supports this patch.');
    expect(lineText(older)).toBeNull();
    expect(show('0_5', '1.0.0')).toContain('This build is older than the game.');
    expect(show('0_5', '0.5.5.10')).toBe('');
    expect(show(null, '1.0.0')).toBe('');
    expect(show('0_5', null)).toBe('');
    expect(show('0_5', '0.5.5.10', true)).toContain('same as the game');
    expect(show(undefined, '1.0.0', true)).toContain('not saved. Import it again');
    expect(show('0_5', '1.0.0', true)).toBe('');
  });
  it('saves the tree version of the active spec and the build target version', () => {
    const two = '<Tree activeSpec="2"><Spec treeVersion="0_4"/><Spec treeVersion="0_5"/></Tree>';
    const c = parsePobXml(xml(two));
    expect([c.treeVersion, c.targetVersion]).toEqual(['0_5', '0_1']);
    expect(parsePobXml(xml('<Tree><Spec treeVersion="0_3"/></Tree>')).treeVersion).toBe('0_3');
    expect(parsePobXml(xml('')).treeVersion).toBeNull();
    expect(parsePobXml(xml('<Tree><Spec treeVersion="too long to be a version"/></Tree>')).treeVersion).toBeNull();
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    saveCharacter(c, store);
    expect(loadCharacter(store)?.treeVersion).toBe('0_5');
    store.setItem('poe2app.character', JSON.stringify({ ...c, treeVersion: undefined }));
    expect(loadCharacter(store)?.treeVersion).toBeNull();
  });
});
