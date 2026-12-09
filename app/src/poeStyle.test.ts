import { describe, expect, it } from 'vitest';
import css from './styles.css?raw';

const files = Object.keys(import.meta.glob('../../data/fonts/*.woff2')).map((f) => f.split('/').pop());
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

describe('STYLE-1 PoE2 look', () => {
  it('self-hosts both fonts: files shipped, no CDN, no image files', () => {
    expect(files.sort()).toEqual(['cinzel-latin.woff2', 'cormorant-garamond-latin.woff2']);
    for (const f of files) expect(css).toContain(`url('/fonts/${f}')`);
    expect(css).not.toMatch(/https?:\/\/(?!www\.w3\.org)[^'")\s]*\.(?:css|woff2?|ttf)|fonts\.googleapis/);
    expect(css).not.toMatch(/url\([^)]*\.(?:png|jpe?g|webp|gif)/);
  });
  it('styles the sidebar, buttons, headings and cards in the PoE2 way', () => {
    for (const s of ["html .nav-item.active", 'html .btn:hover', "'Cormorant Garamond'", "'Cinzel'", 'html .card::before', 'feTurbulence']) expect(css).toContain(s);
  });
  it('keeps text readable (WCAG AA 4.5:1) on the darkest and lightest parts of the new panels', () => {
    const pairs: [string, string][] = [['#f1c46b', '#141830'], ['#c9c2ad', '#0b0a10'], ['#ffe6a8', '#4a3b1d'], ['#f3e2b0', '#2a2419'], ['#f3e2b0', '#14110c'], ['#e6e8f2', '#141830'], ['#8d95b5', '#141830']];
    for (const [fg, bg] of pairs) expect(ratio(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
});
