// CLASS-ART: the hero card shows a gold figure for each of the ten playable classes, and the letter for any other class.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from './styles.css?raw';
import HeroCard from './HeroCard';
import { CLASS_ART_NAMES, getClassArt } from './classArt';
import type { Character } from './pobImport';

const pictures = import.meta.glob('../../data/art/class/*.webp', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const slugs = ['witch', 'sorceress', 'warrior', 'mercenary', 'ranger', 'huntress', 'monk', 'druid', 'duelist', 'shadow'];

const hero = (className: string): string => {
  const character: Character = { schema: 1, source: 'test', importedAt: '2026-12-11T12:00:00.000Z', className, ascendancy: '', level: 80, mainSkill: null, stats: {} };
  return renderToStaticMarkup(createElement(HeroCard, { character, onNavigate: () => undefined }));
};

describe('CLASS-ART the saved pictures', () => {
  it('has one WebP file for each of the ten classes and no others', () => {
    const names = Object.keys(pictures).map((k) => k.slice(k.lastIndexOf('/') + 1)).sort();
    expect(names).toEqual(slugs.map((s) => s + '.webp').sort());
  });
  it('keeps every file a real WebP under 60 kB', () => {
    for (const [file, text] of Object.entries(pictures)) {
      expect(text.slice(0, 4), file).toBe('RIFF');
      expect(text.slice(0, 16), file).toContain('WEBP');
      expect(text.length, file).toBeGreaterThan(2000);
      expect(text.length, file).toBeLessThan(60000);
    }
  });
});

describe('CLASS-ART getClassArt', () => {
  it('names the ten classes', () => {
    expect([...CLASS_ART_NAMES]).toHaveLength(10);
  });
  it('gives each class its own file under ./art/class', () => {
    for (const name of CLASS_ART_NAMES) expect(getClassArt(name)).toBe('./art/class/' + name.toLowerCase() + '.webp');
    expect(getClassArt('Witch')).toBe('./art/class/witch.webp');
    expect(getClassArt('Shadow')).toBe('./art/class/shadow.webp');
  });
  it('gives null for a class with no picture', () => {
    for (const name of ['Marauder', 'Templar', '', 'witch', 'constructor']) expect(getClassArt(name)).toBeNull();
    expect(getClassArt(null)).toBeNull();
    expect(getClassArt(undefined)).toBeNull();
  });
});

describe('CLASS-ART hero card', () => {
  it('shows the picture for a class that has one, with no letter', () => {
    const html = hero('Witch');
    expect(html).toContain('<div class="portrait has-art" aria-hidden="true">');
    expect(html).toContain('<img src="./art/class/witch.webp" alt="" draggable="false"/>');
    expect(html).not.toContain('>W<');
  });
  it('keeps the letter for a class with no picture', () => {
    const html = hero('Marauder');
    expect(html).toContain('<div class="portrait" aria-hidden="true">M</div>');
    expect(html).not.toContain('<img');
  });
  it('has the picture styles', () => {
    expect(css).toContain('.portrait.has-art { padding: 2px; box-sizing: border-box; overflow: hidden; }');
    expect(css).toContain('.portrait img { display: block; width: 100%; height: 100%; object-fit: contain; }');
  });
});
