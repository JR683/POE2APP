// WN1: the What's new page: plain titles, titled sections, a Still Broken card. The real CHANGELOG.md is read.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw from '../../CHANGELOG.md?raw';
import { parseChangelog } from './changelog';
import { KNOWN_ISSUES } from './knownIssues';
import { filterEntries, shownGroups, tidyItem } from './whatsNewLib';
import WhatsNew from './WhatsNew';

const SK2 = 'Skill & Supports tab (SK2, version stays 0.21.56): the gem browser moved into the tab. The tab opens with a My skills card. Changed test: a.test.ts. New: B.tsx, b.test.ts.';
const entries = parseChangelog(raw);

describe('WN1 tidy changelog bullets', () => {
  it('splits a paste bullet into a title, a short description and technical notes', () => {
    const t = tidyItem(SK2);
    expect(t.title).toBe('Skill & Supports tab');
    expect(t.lead).toBe('The gem browser moved into the tab. The tab opens with a My skills card.');
    expect(t.tech).toEqual(['SK2, version stays 0.21.56', 'Changed test: a.test.ts', 'New: B.tsx, b.test.ts']);
    expect(tidyItem('Version 0.21.54, a Show skill dropdown: pick any skill.').title).toBe('A Show skill dropdown');
    expect(tidyItem('App skeleton.').title).toBe('App skeleton');
  });
  it('names the groups: what is new, then fixed, then improvements', () => {
    const g = shownGroups([{ heading: 'Changed', items: ['a'] }, { heading: 'Fixed', items: ['b'] }, { heading: 'Added', items: ['c'] }]);
    expect(g.map((x) => x.group.label)).toEqual(["What's New", 'What Was Fixed', 'Improvements']);
  });
  it('searches every release for all the words', () => {
    const found = filterEntries(entries, 'dual wielding');
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((e) => e.sections.every((s) => s.items.every((i) => /dual/i.test(i) && /wielding/i.test(i))))).toBe(true);
    expect(filterEntries(entries, 'zzzqqq')).toEqual([]);
  });
  it('cleans every bullet in the real CHANGELOG.md', () => {
    const all = entries.flatMap((e) => e.sections.flatMap((s) => s.items));
    expect(all.length).toBeGreaterThan(150);
    for (const i of all) {
      const t = tidyItem(i);
      expect(t.title.length, i.slice(0, 60)).toBeGreaterThan(0);
      expect(t.title + t.lead + t.more, i.slice(0, 60)).not.toMatch(/version stays|New: |Changed tests?:|No existing test/);
    }
  });
});

describe('WN1 the page', () => {
  it('has a real list of what is still broken', () => {
    expect(new Set(KNOWN_ISSUES.map((k) => k.id)).size).toBe(KNOWN_ISSUES.length);
    expect(KNOWN_ISSUES.some((k) => /Path of Building codes/.test(k.title))).toBe(true);
    expect(KNOWN_ISSUES.some((k) => k.id === 'base-stats')).toBe(false);
    expect(KNOWN_ISSUES.some((k) => k.id === 'hit-low')).toBe(false);
  });
  it('draws the jump bar, version buttons, search box and broken list, with no paste clutter', () => {
    const h = renderToStaticMarkup(createElement(WhatsNew));
    for (const t of ['Quick jump', 'href="#wn-known"', 'id="wn-known"', 'All versions', 'Search all changes', 'Show technical notes', 'wn-pill']) expect(h).toContain(t);
    expect(h).not.toMatch(/version stays|New: |Changed tests?:|Technical notes:/);
  });
});
