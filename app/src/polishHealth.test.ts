import { describe, expect, it } from 'vitest';
import css from './styles.css?raw';

const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rules: { selectors: string[]; body: string }[] = [];
for (const m of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  rules.push({ selectors: m[1].split(',').map((s) => s.trim().replace(/\s+/g, ' ')), body: m[2] });
}
const has = (selector: string, decl: RegExp) => rules.some((r) => r.selectors.includes(selector) && decl.test(r.body));

describe('POLISH-1 Build Health labels', () => {
  it('keeps each label and its value on one line', () => {
    expect(has('.health .ratings li > span', /white-space:\s*nowrap\s*;/)).toBe(true);
  });
  it('puts the label and the value in a two-column row with the value at the right', () => {
    expect(has('.health .ratings li', /display:\s*grid\s*;/)).toBe(true);
    expect(has('.health .ratings li', /grid-template-columns:\s*max-content auto\s*;/)).toBe(true);
    expect(has('.health .ratings li', /justify-content:\s*space-between\s*;/)).toBe(true);
    expect(has('.health .ratings li > span:last-child', /text-align:\s*right\s*;/)).toBe(true);
  });
  it('gives the list a little more room next to the ring in a narrow card', () => {
    expect(has('.health', /(^|;)\s*gap:\s*8px\s*;/)).toBe(true);
  });
});
