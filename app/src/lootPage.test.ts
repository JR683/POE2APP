// LOOT1b: the Loot Tracker page (variant B) from sample data, and its wiring.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import shell from './AppShell.tsx?raw';
import css from './styles.css?raw';
import { LootView } from './LootTracker';
import { NAV } from './navItems';
import type { PriceData } from './itemCheck';
import { addDrop, emptyLoot, lootPrices, newMap, startSession } from './lootLib';

const T = Date.parse('2026-12-11T19:00:00Z');
const MIN = 60000;
const line = (name: string, value: number) => ({ id: name, name, category: '', detailsId: '', baseType: '', variant: '', value, volume: 9, listings: 9, change: null, spark: [] });
const cur: PriceData = { fetchedAt: null, primary: 'divine', rates: { exalted: 140 }, names: [], files: [{ schema: 1, kind: 'exchange', type: 'Currency', league: 'Any', fetchedAt: '', primary: 'divine', secondary: null, rates: {}, lines: [line('Chaos Orb', 0.036)] }] };
let d = startSession(emptyLoot(), 'Evening maps', T);
d = addDrop(d, { name: 'Chaos Orb', qty: 6, ex: 5 }, T + MIN);
d = newMap(d, T + 20 * MIN);
d = addDrop(d, { name: 'Example Crown', qty: 1, ex: 280, unique: true }, T + 25 * MIN);
const page = (data = d) => renderToStaticMarkup(createElement(LootView, { data, now: T + 31 * MIN, rate: 140, prices: lootPrices([cur]), onChange: () => undefined }));

describe('LOOT1b Loot Tracker page', () => {
  it('draws variant B: session bar, add form, drops by map, totals, top drops and backup', () => {
    const html = page();
    for (const t of ['Saved in this browser only', 'Session running', 'Evening maps', '0:31:00', 'Quick add:', 'Chaos Orb', 'Map 1', 'Map 2', '310 ex', '2.21 div', '600 ex', 'Top drops', 'Save a backup file', 'Load backup', 'arrives with the game log work', '>Q<']) expect(html).toContain(t);
    expect(html).not.toContain('Pick Client.txt');
  });
  it('shows plain empty states with no session', () => {
    const html = page(emptyLoot());
    for (const t of ['No session running', 'Start session', 'No drops yet', 'Stopped sessions show here.']) expect(html).toContain(t);
  });
  it('is wired in: nav ready, lazy page, one column on narrow screens', () => {
    expect(NAV.find((n) => n.id === 'loot')).toMatchObject({ ready: true });
    expect(shell).toContain("lazy(() => import('./LootTracker'))");
    expect(shell).toContain("active === 'loot'");
    expect(css).toContain('.loot .lt-cwrap { display: grid;');
  });
});
