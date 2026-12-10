import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import sw from '../vite-plugin-release.ts?raw';
import ArtBackground from './ArtBackground';
import BackgroundSettings from './BackgroundSettings';
import { ART_CREDIT, ART_ORDER, DEFAULT_BACKGROUND, PANEL_ART, artForPanel, artLabel, artUrl, loadBackground, nextArt, parseBackground, saveBackground, thumbUrl, upcomingArt } from './backgroundLib';
import { NAV } from './navItems';
import css from './styles.css?raw';
import type { BackgroundApi } from './useBackground';

const files = Object.keys(import.meta.glob('../../data/art/*.webp'));
const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const api = (over = {}): BackgroundApi => ({ settings: DEFAULT_BACKGROUND, shown: 5, upcoming: null, update: () => {}, next: () => {}, pick: () => {}, ...over });

describe('BG-1 and BG-2 art backgrounds', () => {
  it('ships 14 pictures and 14 thumbnails, and the service worker code names no art', () => {
    const names = files.map((f) => f.split('/').pop());
    expect(names).toHaveLength(28);
    for (const n of ART_ORDER) expect(names).toEqual(expect.arrayContaining([artUrl(n).slice(6), thumbUrl(n).slice(6)]));
    expect(sw).not.toMatch(/art\/bg/);
  });
  it('gives every sidebar panel its own picture; 6, 8, 13 and 14 are spares; the order holds all 14', () => {
    expect(Object.keys(PANEL_ART).sort()).toEqual(NAV.map((n) => n.id).sort());
    expect(new Set(Object.values(PANEL_ART)).size).toBe(10);
    expect([...ART_ORDER].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect([artLabel(5), artLabel(11), artLabel(6), artLabel(8)]).toEqual(['Dashboard', 'Settings', 'Dashboard (spare)', 'Dashboard (spare)']);
  });
  it('reads saved settings safely: bad values fall back one by one, and saving works', () => {
    expect(parseBackground(null)).toEqual(DEFAULT_BACKGROUND);
    expect(parseBackground('not json')).toEqual(DEFAULT_BACKGROUND);
    expect(parseBackground('{"on":false,"strength":"loud","mode":"timer","seconds":7,"shuffle":true,"fixed":99}')).toEqual({ ...DEFAULT_BACKGROUND, on: false, mode: 'timer', shuffle: true });
    const m = mem();
    const s = { ...DEFAULT_BACKGROUND, strength: 'bold' as const, mode: 'fixed' as const, fixed: 9, seconds: 300 };
    expect(saveBackground(s, m)).toBe(true);
    expect(loadBackground(m)).toEqual(s);
    expect([saveBackground(s, null), loadBackground(null)]).toEqual([false, DEFAULT_BACKGROUND]);
  });
  it('picks the picture: own picture per panel, fixed, timer keeps it, shuffle never repeats', () => {
    const d = DEFAULT_BACKGROUND;
    expect([artForPanel(d, 'market', 5), artForPanel(d, 'dashboard', 4), artForPanel(d, 'nope', 4)]).toEqual([3, 5, 5]);
    expect(artForPanel({ ...d, mode: 'fixed', fixed: 7 }, 'market', 2)).toBe(7);
    expect(artForPanel({ ...d, mode: 'timer' }, 'market', 11)).toBe(11);
    expect(artForPanel({ ...d, shuffle: true }, 'market', 4, () => 0)).toBe(5);
    expect(nextArt(5, false)).toBe(6);
    expect(nextArt(11, false)).toBe(5);
    expect([nextArt(5, true, () => 0), nextArt(5, true, () => 0.999), nextArt(5, true, () => 1)]).toEqual([6, 11, 11]);
  });
  it('knows which picture to load early', () => {
    const d = DEFAULT_BACKGROUND;
    expect([upcomingArt(d, 'dashboard', 5), upcomingArt(d, 'settings', 11), upcomingArt({ ...d, mode: 'timer' }, 'item', 12)]).toEqual([12, 5, 1]);
    expect([upcomingArt({ ...d, shuffle: true }, 'item', 10), upcomingArt({ ...d, mode: 'fixed' }, 'item', 10), upcomingArt({ ...d, on: false }, 'item', 10)]).toEqual([null, null, null]);
  });
  it('draws the Settings card with every control, the 14 thumbnails and the credit', () => {
    const html = renderToStaticMarkup(createElement(BackgroundSettings, { bg: api() }));
    for (const t of ['Art backgrounds', 'Subtle', 'Normal', 'Bold', 'When I change panel', 'On a timer', '30 s', '1 min', '5 min', 'One fixed picture', 'Shuffle (random order)', 'Next picture', 'Now showing: Dashboard', ART_CREDIT]) expect(html).toContain(t);
    expect(html.match(/-thumb\.webp/g)).toHaveLength(14);
    expect(html).toContain('aria-pressed="true"');
  });
  it('shows each picture whole and centred, never cropped or zoomed in', () => {
    const rule = (sel: string) => css.split('\n').find((l) => l.startsWith(sel + ' {')) ?? '';
    expect(rule('.art-pic')).toMatch(/object-fit: scale-down/);
    expect(rule('.art-pic')).toMatch(/object-position: center/);
    expect(rule('.art-pic')).not.toMatch(/cover/);
    expect(rule('.art-layer')).toMatch(/background-size: cover/);
    expect(rule('.art-layer')).toMatch(/blur\(/);
    expect(rule('.art-bg')).toMatch(/background: #070a14/);
  });
  it('draws two stacked layers, and nothing when art is off', () => {
    const on = renderToStaticMarkup(createElement(ArtBackground, { art: 4, on: true, upcoming: null }));
    expect(on.match(/art-layer/g)).toHaveLength(2);
    expect(on.match(/class="art-pic/g)).toHaveLength(2);
    expect(on).toContain('bg-04.webp');
    expect(on).toContain('aria-hidden="true"');
    expect(renderToStaticMarkup(createElement(ArtBackground, { art: 4, on: false, upcoming: null }))).toBe('');
  });
});
