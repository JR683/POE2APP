// GLOG1c: Game Log in the sidebar and wired in, its styles, and the shared switch on the Loot Tracker.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import shell from './AppShell.tsx?raw';
import css from './styles.css?raw';
import loot from './LootTracker.tsx?raw';
import glog from './GameLog.tsx?raw';
import { PANEL_ART } from './backgroundLib';
import { LootView } from './LootTracker';
import { NAV } from './navItems';
import { emptyLoot, startSession } from './lootLib';

describe('GLOG1c Game Log wiring and the Loot Tracker switch', () => {
  it('adds Game Log under Loot Tracker, lazy, with its own picture and narrow-window styles', () => {
    const ids = NAV.map((n) => n.id);
    expect(ids.indexOf('glog')).toBe(ids.indexOf('loot') + 1);
    expect(NAV.find((n) => n.id === 'glog')).toMatchObject({ label: 'Game Log', ready: true });
    expect(shell).toContain("lazy(() => import('./GameLog'))");
    expect(shell).toContain("active === 'glog'");
    expect(glog).toContain('export default function GameLog()');
    expect(PANEL_ART.glog).toBe(13);
    expect(css).toContain('.glog .gl-cols { display: grid;');
    expect(css).toContain('@media (max-width: 1180px) { .glog .gl-cols');
  });
  it('puts the shared switch in the Loot Tracker panel and reloads after a log map', () => {
    const html = renderToStaticMarkup(createElement(LootView, { data: startSession(emptyLoot(), 'Maps', Date.now()), now: Date.now(), rate: null, prices: new Map(), onChange: () => undefined }));
    for (const t of ['Maps from the game log', 'Start a new Loot Tracker map on each new map zone', 'role="switch"', 'aria-checked="true"', 'on the Game Log page']) expect(html).toContain(t);
    expect(html).not.toContain('arrives with the game log work');
    expect(loot).toContain('window.addEventListener(LOOT_EVENT, reload)');
  });
});
