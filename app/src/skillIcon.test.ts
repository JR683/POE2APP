// SK1: skill and support gem pictures (Jerry's PC only), the letter box fallback, and the word Unique once on the gear notes card.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import fetchScript from '../scripts/fetch-data.mjs?raw';
import { GearItemBlock } from './GearNotes';
import { SkillIcon, SupportChip } from './SkillIcon';
import { gemKey, mergeIconIndex, parseIconIndex, skillFor, skillRefs } from './iconsLib';

const R = 'https://repoe-fork.github.io/poe2/Art/2DArt/SkillIcons/';
const [F1, F2, F3, F4] = ['1', '2', '3', '4'].map((d) => d.repeat(16) + '.webp');
const gem = (name: string, type: string, color: string, icon: string, state = 'released') => ({ base_item: { display_name: name, release_state: state }, gem_type: type, color, icon_dds_file: 'Art/2DArt/SkillIcons/' + icon + '.dds' });
const index = parseIconIndex(JSON.stringify({ files: { 'Morior Invictus': F4 }, skills: { 'Harbinger of Madness': F1 }, supports: { Execute: F2, Freeze: F3 }, colors: { 'Harbinger of Madness': 'w', 'Ice Nova': 'b' } }));
const img = (f: string) => ({ kind: 'img', src: './icons/items/' + f });
const uniques = (h: string): number => (h.match(/>Unique\b/g) ?? []).length;

describe('SK1 gem names and RePoE refs', () => {
  it('drops the level numeral, so every level of a gem shares one picture', () => {
    expect(['Execute II', 'Brutality III', ' Cooldown Recovery II ', 'Fist of War IV', 'Heft', 'Harbinger of Madness'].map(gemKey)).toEqual(['Execute', 'Brutality', 'Cooldown Recovery', 'Fist of War', 'Heft', 'Harbinger of Madness']);
  });
  it('reads skill_gems: skills and supports apart, first picture per name, skill colours, no DNT, unreleased or foreign address', () => {
    const r = skillRefs({
      a: gem('Harbinger of Madness', 'active', 'w', '4k/Murkmaw'), b: gem('Execute II', 'support', 'r', 'Support/4k/ExecuteSupport'), c: gem('Execute III', 'support', 'r', 'Support/4k/Other'),
      d: gem('Unleash', 'support', 'b', 'Support/4k/UnleashSupport'), e: gem('Unleash', 'spirit', 'b', '4k/Unleash'), f: gem('[DNT] Odd', 'active', 'r', '4k/Odd'),
      g: gem('Ice Nova', 'active', 'b', '4k/IceNova', 'unreleased'), h: { base_item: { display_name: 'Bad', release_state: 'released' }, icon_dds_file: 'https://evil.example/x.webp' },
    });
    expect(r.skills).toEqual([{ name: 'Harbinger of Madness', url: R + '4k/Murkmaw.webp' }, { name: 'Unleash', url: R + '4k/Unleash.webp' }]);
    expect(r.supports).toEqual([{ name: 'Execute', url: R + 'Support/4k/ExecuteSupport.webp' }, { name: 'Unleash', url: R + 'Support/4k/UnleashSupport.webp' }]);
    expect(r.colors).toEqual({ 'Harbinger of Madness': 'w', Unleash: 'b' });
    expect(skillRefs(null)).toEqual({ skills: [], supports: [], colors: {} });
  });
});

describe('SK1 index', () => {
  it('keeps old indexes valid, reads the gem maps dropping bad entries, and merges add-only', () => {
    const old = parseIconIndex(`{"files":{"Divine Orb":"${F1}"}}`);
    expect([old.skills, old.supports, old.colors]).toEqual([undefined, undefined, undefined]);
    expect(parseIconIndex(`{"files":{},"skills":{"A":"x.png","B":"${F1}"},"colors":{"B":"z","C":"g","__proto__":"r"}}`)).toEqual({ schema: 1, files: {}, skills: { B: F1 }, colors: { C: 'g' } });
    const m = mergeIconIndex(index, {}, {}, {}, { 'Soaring Midnight': F3 }, { Heft: F1 }, { 'Soaring Midnight': 'w' });
    expect([m.files, m.skills, m.supports]).toEqual([{ 'Morior Invictus': F4 }, { 'Harbinger of Madness': F1, 'Soaring Midnight': F3 }, { Execute: F2, Freeze: F3, Heft: F1 }]);
    expect(m.colors).toEqual({ 'Harbinger of Madness': 'w', 'Ice Nova': 'b', 'Soaring Midnight': 'w' });
  });
});

describe('SK1 picture or fallback', () => {
  it('skill: its picture by name without the numeral, else a letter box in its gem colour (silver-white when unknown)', () => {
    expect(skillFor(index, 'Harbinger of Madness')).toEqual(img(F1));
    expect(skillFor(index, 'Execute II', true)).toEqual(img(F2));
    expect(skillFor(index, 'Execute')).toEqual({ kind: 'letter', letter: 'E', color: 'w' });
    expect(skillFor(index, 'Ice Nova')).toEqual({ kind: 'letter', letter: 'I', color: 'b' });
    expect(skillFor(null, 'raise Shield')).toEqual({ kind: 'letter', letter: 'R', color: 'w' });
  });
  it('draws the 24px skill picture and the 16px support picture; without one, the letter box and a text-only chip', () => {
    expect(renderToStaticMarkup(createElement(SkillIcon, { name: 'Harbinger of Madness', index }))).toContain(`<img class="sk-ico" src="./icons/items/${F1}"`);
    expect(renderToStaticMarkup(createElement(SkillIcon, { name: 'Soaring Midnight', index: null }))).toBe('<span class="sk-ico sk-letter gem-w" aria-hidden="true">S</span>');
    expect(renderToStaticMarkup(createElement(SupportChip, { name: 'Execute II', index }))).toContain(`<span class="chip sup-pic"><img src="./icons/items/${F2}"`);
    expect(renderToStaticMarkup(createElement(SupportChip, { name: 'Heft', index }))).toBe('<span class="chip">Heft</span>');
  });
});

describe('SK1 gear notes card', () => {
  const block = (name: string) => ({ name, base: 'Flanged Mace', unique: true, lines: [], skills: [{ name: 'Harbinger of Madness', supports: ['Freeze', 'Execute II', 'Heft'] }] });
  it('shows the word Unique once: with the gold Q box, and with the unique\'s own picture', () => {
    const q = renderToStaticMarkup(createElement(GearItemBlock, { b: block('Sadist'), icons: index }));
    expect(q).toContain('item-ico-unique');
    expect(q).not.toContain('gn-rar');
    expect(uniques(q)).toBe(1);
    const own = renderToStaticMarkup(createElement(GearItemBlock, { b: block('Morior Invictus'), icons: index }));
    expect(own).toContain('<span class="chip gn-rar">Unique</span>');
    expect(uniques(own)).toBe(1);
    expect(uniques(renderToStaticMarkup(createElement(GearItemBlock, { b: block('Sadist'), icons: null })))).toBe(1);
  });
  it('puts the skill picture before the name and support pictures in the chips; public site: letter box, text chips', () => {
    const local = renderToStaticMarkup(createElement(GearItemBlock, { b: block('Sadist'), icons: index }));
    expect(local).toContain(`<div class="gn-sline"><img class="sk-ico" src="./icons/items/${F1}"`);
    expect(local).toContain('<span class="gn-sname">Harbinger of Madness</span>');
    expect(local).toContain(`<span class="chip sup-pic"><img src="./icons/items/${F3}"`);
    expect(local).toContain('<span class="chip">Heft</span>');
    const pub = renderToStaticMarkup(createElement(GearItemBlock, { b: block('Sadist'), icons: null }));
    expect(pub).toContain('<div class="gn-sline"><span class="sk-ico sk-letter gem-w" aria-hidden="true">H</span><span class="gn-sname">Harbinger of Madness</span></div>');
    expect(pub).not.toContain('<img');
  });
  it('downloads gem pictures only in the --icons step', () => {
    expect(fetchScript).toContain('skillRefs(');
    expect(fetchScript).toContain('skill_gems.min.json');
    expect(fetchScript).toContain("args.includes('--icons') && iconsAllowed(process.env)");
  });
});
