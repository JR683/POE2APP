import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Dashboard from './Dashboard';
import ItemCard from './ItemCard';
import Sidebar from './Sidebar';
import { DEFAULT_NAV, NAV } from './navItems';

describe('sidebar', () => {
  it('lists the mockup sections in order and opens on Dashboard', () => {
    expect(NAV.map((n) => n.label)).toEqual(['Dashboard', 'Item Analyzer', 'Build Planner', 'Passive Tree', 'Skill & Supports', 'Market Intel', 'Character', 'Loot Tracker', 'Game Log', 'Recommendations', 'Settings']);
    expect(DEFAULT_NAV).toBe('dashboard');
    const html = renderToStaticMarkup(createElement(Sidebar, { active: 'dashboard', onSelect: () => undefined }));
    expect(html).toContain('POE2');
    expect(html).toContain('nav-item active');
    expect(html).not.toContain('Path of Exile 2 Companion');
  });
});

describe('dashboard and item card', () => {
  it('shows the import state and placeholder cards', () => {
    const html = renderToStaticMarkup(createElement(Dashboard, { onNavigate: () => undefined }));
    expect(html).toContain('Import your character');
    for (const title of ['Build Health', 'Next Upgrade', 'Character Overview', 'Latest Item Analysis', 'Market Intelligence', 'Your Builds', 'Build Discovery', 'Passive Tree Optimizer', 'Progression Advisor', 'Support Gem Analysis']) {
      expect(html).toContain(title);
    }
    expect(html).not.toContain('Game Agent');
  });

  it('colours an item card by rarity', () => {
    const html = renderToStaticMarkup(createElement(ItemCard, { name: 'Profane Scepter', rarity: 'rare' }, 'mod'));
    expect(html).toContain('rarity-rare');
    expect(html).toContain('Profane Scepter');
  });
});
