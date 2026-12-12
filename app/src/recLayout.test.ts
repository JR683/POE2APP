// REC3: the Recommendations layout: jump bar, full-width gear stats with slot pills, two balanced rows, bold coloured titles.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from './styles.css?raw';
import type { SlotGroup } from './recAdvice';
import { REC_SECTIONS, isWeakSlot, pickSlots, shortSlot, slotKey } from './recLayoutLib';
import { JumpBar, RecommendationsView, SlotPills } from './RecommendationsPage';

const noop = () => undefined;
const G = (slot: string): SlotGroup => ({ slot, why: '', stats: [] });
const GROUPS = [G('Weapon'), G('Off-hand (Shield or second weapon)'), G('Body Armour'), G('Helmet'), G('Rings and Amulet')];

describe('REC3 slot filter', () => {
  it('shows every slot, or just the picked one, and falls back to all', () => {
    expect(pickSlots(GROUPS, 'all').shown).toHaveLength(5);
    expect(pickSlots(GROUPS, 'Helmet')).toEqual({ sel: 'Helmet', shown: [GROUPS[3]] });
    expect(pickSlots(GROUPS, 'Quiver')).toEqual({ sel: 'all', shown: GROUPS });
  });
  it('matches the weakest worn slots to the stats groups', () => {
    expect(slotKey('Ring 2')).toBe(slotKey('Rings and Amulet'));
    expect(slotKey('Weapon 2')).toBe(slotKey('Off-hand (Shield or second weapon)'));
    expect(isWeakSlot('Rings and Amulet', ['Helmet', 'Ring 1'])).toBe(true);
    expect(isWeakSlot('Body Armour', ['Helmet', 'Ring 1'])).toBe(false);
    expect(shortSlot('Off-hand (Shield or second weapon)')).toBe('Off-hand');
  });
});

describe('REC3 layout', () => {
  it('has a jump bar with the five sections', () => {
    expect(REC_SECTIONS.map((s) => s.label)).toEqual(['Defence Gaps', 'Weakest Gear', 'Gear Stats', 'Supports', 'Passives']);
    const h = renderToStaticMarkup(createElement(JumpBar));
    for (const s of REC_SECTIONS) expect(h).toContain('data-target="' + s.id + '"');
  });
  it('has an all slots pill, one pill per slot and a dot on the weakest slots', () => {
    const h = renderToStaticMarkup(createElement(SlotPills, { groups: GROUPS, sel: 'all', weak: ['Helmet'], onSel: noop }));
    expect(h).toContain('All slots');
    expect(h).toContain('>Off-hand<');
    expect(h.split('rec-dot').length - 1).toBe(1);
    expect(h).toContain('aria-pressed="true"');
  });
  it('puts the five sections in order, in two rows of two around a full width gear card', () => {
    const h = renderToStaticMarkup(createElement(RecommendationsView, { character: null, pack: null, set: null, advice: null, pick: null, query: '', onPick: noop, onQuery: noop }));
    const at = REC_SECTIONS.map((s) => h.indexOf('id="' + s.id + '"'));
    expect(at.every((n) => n > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(h.split('class="rec-grid"').length - 1).toBe(2);
    expect(h).toContain('Gear Stats to Look For');
  });
  it('makes the section and slot titles bold and gold', () => {
    expect(css).toMatch(/\.rec \.card h3[^{]*\{[^}]*font-weight: 700; color: var\(--gold-hi\)/);
    expect(css).toMatch(/\.rec \.rec-how span[^{]*\{[^}]*font-weight: 700/);
  });
});
