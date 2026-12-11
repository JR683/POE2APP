// IC1: item icons saved once on Jerry's own PC and never downloaded in CI (ICONS1: the saved files are committed and ship in the public build).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import gitignore from '../../.gitignore?raw';
import fetchScript from '../scripts/fetch-data.mjs?raw';
import deploy0 from '../../.github/workflows/deploy.yml?raw';
import sw from '../vite-plugin-release.ts?raw';
import ItemIcon, { loadIconIndex } from './ItemIcon';
import { MarketTable } from './MarketView';
import { iconRefs, iconSrc, iconUrl, iconsAllowed, mergeIconIndex, parseIconIndex } from './iconsLib';

const G = '/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ3VycmVuY3lNb2RWYWx1ZXMiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/2986e220b3/CurrencyModValues.png';
const A = 'https://web.poecdn.com' + G;
const F1 = '0123456789abcdef.webp';

describe('IC1 icon addresses', () => {
  it('accepts only GGG generated item pictures, made absolute', () => {
    expect(iconUrl(G)).toBe(A);
    expect(iconUrl(A)).toBe(A);
    for (const bad of ['https://evil.example/gen/image/x.png', 'https://web.poecdn.com/image/Art/x.png', A + '?a=<b>', '', 'javascript:alert(1)']) expect(iconUrl(bad)).toBe('');
  });
  it('reads exchange items, core items and unique lines, one per name', () => {
    const raw = { core: { items: [{ name: 'Divine Orb', image: G }] }, items: [{ name: 'Divine Orb', image: G }, { name: 'Chaos Orb', image: '' }], lines: [{ name: "Sadist's Mercy", icon: A }, { name: '', icon: G }] };
    expect(iconRefs(raw).map((r) => r.name)).toEqual(['Divine Orb', "Sadist's Mercy"]);
    expect(iconRefs(null)).toEqual([]);
  });
});

describe('IC1 index', () => {
  it('keeps only icon file names, and never drops a known name', () => {
    const old = parseIconIndex(`{"files":{"Divine Orb":"${F1}","Bad":"../x.webp","__proto__":"${F1}"}}`);
    expect(old.files).toEqual({ 'Divine Orb': F1 });
    expect(parseIconIndex('not json')).toEqual({ schema: 1, files: {} });
    expect(mergeIconIndex(old, { 'Chaos Orb': 'fedcba9876543210.webp', Evil: 'x.png' }).files).toEqual({ 'Chaos Orb': 'fedcba9876543210.webp', 'Divine Orb': F1 });
  });
  it('gives the app only its own ./icons/items address, or null', () => {
    const i = parseIconIndex(`{"files":{"Divine Orb":"${F1}"}}`);
    expect(iconSrc(i, 'Divine Orb')).toBe('./icons/items/' + F1);
    expect(iconSrc(i, 'toString')).toBeNull();
    expect(iconSrc(null, 'Divine Orb')).toBeNull();
  });
  it('reads the index from this site once a visit, and gives null when it is missing', async () => {
    const calls: string[] = [];
    const f = (async (u: string) => {
      calls.push(u);
      return new Response('', { status: 404 });
    }) as unknown as typeof fetch;
    expect(await loadIconIndex(f, true)).toBeNull();
    await loadIconIndex(f, true);
    expect(calls).toEqual(['./icons/items/index.json']);
  });
});

describe('IC1 pictures on the page', () => {
  const i = parseIconIndex(`{"files":{"Divine Orb":"${F1}"}}`);
  it('shows a saved icon, or a placeholder the app draws with no picture at all', () => {
    expect(renderToStaticMarkup(createElement(ItemIcon, { name: 'Divine Orb', index: i }))).toContain('src="./icons/items/' + F1 + '"');
    const none = renderToStaticMarkup(createElement(ItemIcon, { name: 'nightfall', index: i, size: 'md' }));
    expect(none).toContain('item-ico-none');
    expect(none).toContain('>N</span>');
    expect(none).not.toContain('<img');
  });
  it('puts the icon in the Markets name cell', () => {
    const line = { id: 'divine', name: 'Divine Orb', category: 'Currency', detailsId: 'divine-orb', baseType: '', variant: '', value: 1, volume: 6680, listings: null, change: 1, spark: [] };
    const html = renderToStaticMarkup(createElement(MarketTable, { lines: [line], kind: 'exchange', units: [], unitId: 'auto', names: [], icons: i }));
    expect(html).toContain('<span class="mk-name"><img class="item-ico item-ico-sm" src="./icons/items/' + F1 + '"');
  });
});

describe('IC1 downloaded only on the maintainer PC, never fetched in CI', () => {
  it('allows icons only when neither GITHUB_ACTIONS nor CI is set', () => {
    expect(iconsAllowed({})).toBe(true);
    for (const env of [{ CI: 'true' }, { CI: '1' }, { GITHUB_ACTIONS: 'true' }, { CI: 'true', GITHUB_ACTIONS: 'true' }]) expect(iconsAllowed(env)).toBe(false);
    expect(iconsAllowed({ CI: 'false', GITHUB_ACTIONS: '' })).toBe(true);
  });
  it('downloads icons only with --icons on Jerry\'s own PC, skips saved ones and keeps the add-only index', () => {
    expect(fetchScript).toContain("args.includes('--icons') && iconsAllowed(process.env)");
    expect(fetchScript).toContain('if (wantIcons) {');
    expect(fetchScript).toContain('existsSync(join(iconDir, file))');
    expect(fetchScript).toContain('mergeIconIndex');
    expect(gitignore.split(/\r?\n/)).not.toContain('data/icons/items/*');
  });
  it('leaves the deploy workflow without any icon step, so the hourly deploy never fetches or ships icons', () => {
    expect(deploy0).not.toContain('icons/items');
    expect(deploy0).not.toContain('actions/cache/');
  });
  it('goes to the network first in the service worker, and is asked for only in a build made with icons', async () => {
    expect(sw).toContain("endsWith('/icons/items/index.json')");
    const calls: string[] = [];
    const f = (async (u: string) => {
      calls.push(u);
      return new Response('', { status: 404 });
    }) as unknown as typeof fetch;
    expect(await loadIconIndex(f, false)).toBeNull();
    expect(calls).toEqual([]);
  });
});
