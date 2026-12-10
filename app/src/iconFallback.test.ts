// IC2: RePoE base, family and unique pictures (Jerry's PC only) and the gold Q box for a unique with no picture of its own.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import fetchScript from '../scripts/fetch-data.mjs?raw';
import ItemIcon from './ItemIcon';
import { GearItemBlock } from './GearNotes';
import { baseClassMap, classOf, iconFor, mergeIconIndex, parseIconIndex, repoeArtUrl, repoeRefs } from './iconsLib';

const R = 'https://repoe-fork.github.io/poe2/';
const A = (p: string) => R + 'Art/2DItems/' + p + '.webp';
const [F1, F2, F3, F4] = ['1', '2', '3', '4'].map((d) => d.repeat(16) + '.webp');
const index = parseIconIndex(JSON.stringify({ files: { 'Morior Invictus': F1 }, bases: { 'Sapphire Ring': F2, 'Grand Regalia': F4 }, classes: { 'One Hand Sword': F3, 'Body Armour': F3 } }));
const img = (f: string) => ({ kind: 'img', src: './icons/items/' + f });
const b = (name: string, cls: string, drop: number, art: string, state = 'released') => ({ domain: 'item', release_state: state, item_class: cls, name, drop_level: drop, visual_identity: { dds_file: 'Art/2DItems/' + art + '.dds' } });

describe('IC2 RePoE pictures', () => {
  it('accepts only RePoE Art pictures as .webp', () => {
    expect(repoeArtUrl('Art/2DItems/Rings/Basetypes/SapphireRing.dds')).toBe(A('Rings/Basetypes/SapphireRing'));
    expect(repoeArtUrl('Art/2DItems/Uniques/The Auspex.dds')).toBe(A('Uniques/The%20Auspex'));
    for (const bad of [R + 'Art/x.png', 'https://evil.example/poe2/Art/x.webp', R + 'Metadata/x.webp', R + 'Art/../x.webp', 'Art/x.dds?a=1', '']) expect(repoeArtUrl(bad)).toBe('');
  });
  const r = repoeRefs({
    'Items/FourRing4': b('Sapphire Ring', 'Ring', 12, 'Rings/SapphireRing'), 'Items/FourRing1': b('Iron Ring', 'Ring', 1, 'Rings/IronRing'),
    'Items/RingDemigods1': b('Golden Hoop', 'Ring', 0, 'Rings/DemigodsBand'), 'Items/HelmetDemigods1': b('Golden Visage', 'Helmet', 1, 'Helmets/Demigods', 'unique_only'),
    'Items/FourHelmet1': b('Golden Visage', 'Helmet', 1, 'Helmets/Basetypes/HelmetStr01'), 'Items/Hidden': b('Hidden', 'HiddenItem', 1, 'Hidden'), 'Items/Dnt': b('[DNT] Ring', 'Ring', 0, 'Rings/Dnt'),
  }, { 1: { name: 'Astramentis', visual_identity: { dds_file: 'Art/2DItems/Amulets/Astramentis.dds' } }, 2: { name: 'Headhunter', visual_identity: { dds_file: 'Art/2DItems/Belts/Headhunter.dds' } } }, new Set(['Headhunter']));
  it('gives each base name its picture (released first), one family picture per class (lowest drop, no Demigod id), and only missing uniques', () => {
    expect(r.bases).toEqual([{ name: 'Sapphire Ring', url: A('Rings/SapphireRing') }, { name: 'Iron Ring', url: A('Rings/IronRing') }, { name: 'Golden Hoop', url: A('Rings/DemigodsBand') }, { name: 'Golden Visage', url: A('Helmets/Basetypes/HelmetStr01') }]);
    expect(r.classes).toEqual([{ name: 'Ring', url: A('Rings/IronRing') }, { name: 'Helmet', url: A('Helmets/Basetypes/HelmetStr01') }]);
    expect(r.uniques).toEqual([{ name: 'Astramentis', url: A('Amulets/Astramentis') }]);
    expect(repoeRefs(null, null)).toEqual({ bases: [], classes: [], uniques: [] });
  });
});

describe('IC2 index', () => {
  it('keeps old indexes valid and reads the new maps, dropping bad entries', () => {
    const old = parseIconIndex(`{"files":{"Divine Orb":"${F1}"}}`);
    expect(old.bases).toBeUndefined();
    expect(iconFor(old, { name: 'Divine Orb' })).toEqual(img(F1));
    const next = parseIconIndex(`{"files":{},"bases":{"Iron Ring":"${F2}","Bad":"x.png"},"classes":{"Ring":"${F3}","__proto__":"${F3}"}}`);
    expect([next.bases, next.classes]).toEqual([{ 'Iron Ring': F2 }, { Ring: F3 }]);
  });
  it('merges add-only', () => {
    const m = mergeIconIndex(index, { 'Chaos Orb': F2 }, { 'Iron Ring': F1, Evil: 'x.png' }, { Ring: F2 });
    expect(m.files).toEqual({ 'Chaos Orb': F2, 'Morior Invictus': F1 });
    expect(m.bases).toEqual({ 'Grand Regalia': F4, 'Iron Ring': F1, 'Sapphire Ring': F2 });
    expect(m.classes).toEqual({ 'Body Armour': F3, 'One Hand Sword': F3, Ring: F2 });
  });
});

describe('IC2 picture order', () => {
  it('rare, magic and normal: own picture, then base, then family, then the letter', () => {
    expect(iconFor(index, { name: 'Glyph Knuckle', base: 'Sapphire Ring', itemClass: 'Ring' })).toEqual(img(F2));
    expect(iconFor(index, { name: 'Sapphire Ring', base: '' })).toEqual(img(F2));
    expect(iconFor(index, { name: 'Storm Brand', base: 'Falchion', itemClass: 'One Hand Sword' })).toEqual(img(F3));
    expect(iconFor(index, { name: 'Gale Talons', base: 'Ancient Cuffs', itemClass: 'Gloves' })).toEqual({ kind: 'letter', letter: 'G' });
  });
  it('unique: own picture, else the gold Q box with its type, never base or family art', () => {
    expect(iconFor(index, { name: 'Morior Invictus', base: 'Grand Regalia', unique: true, itemClass: 'Body Armour' })).toEqual(img(F1));
    expect(iconFor(index, { name: "Kaom's Heart", base: 'Grand Regalia', unique: true, itemClass: 'Body Armour' })).toEqual({ kind: 'unique', type: 'Unique Body Armour' });
    expect(iconFor(index, { name: 'Glyph', base: 'Sapphire Ring', unique: true })).toEqual({ kind: 'unique', type: 'Unique' });
  });
  it('looks up the item class of a base name, never an inherited key', () => {
    const map = baseClassMap([{ name: 'Sapphire Ring', itemClass: 'Ring' }, { name: 'Energy Blade', itemClass: 'One Hand Sword' }, { name: 'Energy Blade', itemClass: 'Two Hand Sword' }, null]);
    expect(map).toEqual({ 'Sapphire Ring': 'Ring', 'Energy Blade': 'One Hand Sword' });
    expect(classOf(map, 'Nope', 'Sapphire Ring')).toBe('Ring');
    expect(classOf(map, 'constructor', 'toString')).toBe('');
  });
});

describe('IC2 on the page', () => {
  it('draws the gold Q box with the type chip beside it, and no picture', () => {
    const html = renderToStaticMarkup(createElement(ItemIcon, { name: 'Glyph', index, size: 'md', unique: true, itemClass: 'Ring' }));
    expect(html).toContain('item-ico-unique');
    expect(html).toContain('>Q</span><span class="chip item-ico-type">Unique Ring</span>');
    expect(html).not.toContain('<img');
  });
  it('shows a base picture for a rare, and the Q box for a unique on the gear notes card', () => {
    expect(renderToStaticMarkup(createElement(ItemIcon, { name: 'Glyph Knuckle', index, base: 'Sapphire Ring' }))).toContain('src="./icons/items/' + F2 + '"');
    const block = { name: "Kaom's Heart", base: 'Grand Regalia', unique: true, skills: [], lines: [] };
    const html = renderToStaticMarkup(createElement(GearItemBlock, { b: block, icons: index, classes: { 'Grand Regalia': 'Body Armour' } }));
    expect(html).toContain('Unique Body Armour');
    expect(html).not.toContain(F4);
  });
  it('downloads RePoE pictures only in the --icons step, at most 1500 new a run', () => {
    expect(fetchScript).toContain('repoeRefs(');
    expect(fetchScript).toContain('const ICON_MAX = 1500;');
    expect(fetchScript).toContain("args.includes('--icons') && iconsAllowed(process.env)");
  });
});
