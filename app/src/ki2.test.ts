// KI2: class starting stats from Path of Building (PoE2 fork), checked against the live 1.0 level 1 Duelist: Str 11, Dex 11, Int 7, Life 50, Mana 48, Evasion 7.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { CLASS_BASE, classStart, parseClassBase } from './defence/classBase';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import type { CharacterLike } from './defence/view';
import { DefenceBody } from './DefenceView';
import { DEFAULT_DEFENCE } from './defenceUi';
import { KNOWN_ISSUES } from './knownIssues';

const pack = loadPack(JSON.parse(raw10));
const set: PackSet = { packs: [{ id: pack.id, file: pack.id + '.json', label: '1.0 (current)', isDefault: true, patch: pack.patch, pack }], errors: [] };
const tab = (extra: object) => renderToStaticMarkup(createElement(DefenceBody, { character: { ...(rolow as unknown as CharacterLike), ...extra } as CharacterLike, set, settings: DEFAULT_DEFENCE, onChange: () => undefined }));

describe('KI2 the class base file', () => {
  it('names its source commit and has the ten 1.0 classes, each with 29 attribute points', () => {
    expect(CLASS_BASE).not.toBeNull();
    const f = CLASS_BASE!;
    expect(f.source.url).toContain('/PathOfBuilding-PoE2/' + f.source.commit + '/');
    expect(f.source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(Object.keys(f.classes).sort()).toEqual(['Druid', 'Duelist', 'Huntress', 'Mercenary', 'Monk', 'Ranger', 'Shadow', 'Sorceress', 'Warrior', 'Witch']);
    for (const a of Object.values(f.classes)) expect(a.str + a.dex + a.int).toBe(29);
    expect(parseClassBase('{"schema": 2}')).toBeNull();
    expect(parseClassBase('not json')).toBeNull();
  });
});

describe('KI2 starting values', () => {
  it('the level 1 Duelist matches the live game', () => {
    const s = classStart(CLASS_BASE, 'Duelist', 1)!;
    expect([s.str, s.dex, s.int, s.life, s.mana, s.evasion]).toEqual([11, 11, 7, 50, 48, 7]);
  });
  it('adds 12 Life and 4 Mana a level, keeps the level between 1 and 100, and knows only 1.0 classes', () => {
    const s = classStart(CLASS_BASE, 'Duelist', 14)!;
    expect([s.life, s.mana]).toEqual([12 * 14 + 16 + 22, 4 * 14 + 30 + 14]);
    expect(s.lifeMaths).toBe('12 x 14 + 16 = 184, plus 2 x 11 Strength = 206');
    expect(classStart(CLASS_BASE, 'Duelist', 0)!.level).toBe(1);
    expect(classStart(CLASS_BASE, 'Duelist', 150)!.level).toBe(100);
    expect(classStart(CLASS_BASE, 'Marauder', 10)).toBeNull();
    expect(classStart(null, 'Duelist', 10)).toBeNull();
  });
});

describe('KI2 the Defence tab', () => {
  it('shows the Class starting stats card for a Warrior at level 80', () => {
    const h = tab({});
    for (const t of ['Class starting stats', 'Warrior at level 80', '<small>Strength</small><b>15</b>', '<b>1,006</b>', '<b>364</b>', '12 x 80 + 16 = 976, plus 2 x 15 Strength = 1006']) expect(h).toContain(t);
  });
  it('says so for a class Path of Building has no 1.0 values for, and drops the known issue', () => {
    expect(tab({ className: 'Marauder' })).toContain('Path of Building has no 1.0 starting values for Marauder yet.');
    expect(tab({ className: '' })).toContain('This character has no class name');
    expect(KNOWN_ISSUES.some((k) => k.id === 'base-stats')).toBe(false);
    expect(KNOWN_ISSUES.some((k) => k.id === 'pob-gems')).toBe(true);
  });
});
