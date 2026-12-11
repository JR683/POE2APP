// ICONS1: the saved item and gem pictures are committed and ship in the public build (GitHub Pages and the installed app), with a credit line.
// The app still asks no other site for them: it reads them from ./icons/items on its own site.
import { describe, expect, it } from 'vitest';
import agents from '../../AGENTS.md?raw';
import readme from '../../README.md?raw';
import gitattributes from '../../.gitattributes?raw';
import gitignore from '../../.gitignore?raw';
import deploy from '../../.github/workflows/deploy.yml?raw';
import indexRaw from '../../data/icons/items/index.json?raw';
import viteConfig from '../vite.config.ts?raw';
import plugin from '../vite-plugin-release.ts?raw';
import shell from './AppShell.tsx?raw';
import { ICON_CREDIT, isIconFile, parseIconIndex } from './iconsLib';

const onDisk = new Set(Object.keys(import.meta.glob('../../data/icons/items/*.webp')).map((k) => k.slice(k.lastIndexOf('/') + 1)));
const index = parseIconIndex(indexRaw);
const refs = (): string[] => [index.files, index.bases ?? {}, index.classes ?? {}, index.skills ?? {}, index.supports ?? {}].flatMap((m) => Object.values(m));

describe('ICONS1 the saved pictures are in the project', () => {
  it('has an index with items, skills and supports, and a file for every name in it', () => {
    expect(Object.keys(index.files).length).toBeGreaterThan(100);
    expect(Object.keys(index.skills ?? {}).length).toBeGreaterThan(0);
    expect(Object.keys(index.supports ?? {}).length).toBeGreaterThan(0);
    expect(onDisk.size).toBeGreaterThan(500);
    expect(refs().every(isIconFile)).toBe(true);
    expect(refs().filter((f) => !onDisk.has(f))).toEqual([]);
  });
  it('is no longer ignored by git, marks .webp as binary, and still ignores downloaded data', () => {
    const lines = gitignore.split(/\r?\n/);
    expect(lines).not.toContain('data/icons/items/*');
    expect(lines).toContain('data/prices/*');
    expect(lines).toContain('data/game/*');
    expect(gitattributes).toMatch(/\*\.webp\s+binary/);
  });
});

describe('ICONS1 shipped in every build, never fetched in CI', () => {
  it('has no icon gate in vite.config.ts or the build plugin; the public folder copy ships the pictures', () => {
    expect(viteConfig).not.toContain('iconsAllowed');
    expect(viteConfig).toContain("existsSync(fileURLToPath(new URL('../data/icons/items/index.json', import.meta.url)))");
    expect(viteConfig).toContain("publicDir: '../data'");
    for (const gone of ['iconsAllowed', 'rmSync', 'cpSync']) expect(plugin).not.toContain(gone);
    expect(plugin).toContain("throw new Error('release-assets: data/icons/items is in the checkout but did not reach the build')");
  });
  it('leaves the deploy workflow alone: no icon step and no --icons download', () => {
    expect(deploy).not.toContain('icons/items');
    expect(deploy).not.toContain('--icons');
  });
  it('does not precache the pictures; the service worker keeps each one in its own cache the first time it is shown', () => {
    expect(plugin).toContain('...Object.keys(bundle)]');
    expect(plugin).not.toContain('readdirSync');
    expect(plugin).toContain("const ICONS = 'poe2app-icons';");
    expect(plugin).toContain("k !== CACHE && k !== ICONS");
    expect(plugin).toContain("url.pathname.endsWith('.webp')");
    expect(plugin).toContain('iconResponse(request, isIndex)');
    expect(plugin).toContain("const isIndex = url.pathname.endsWith('/icons/items/index.json');");
  });
});

describe('ICONS1 credit and notes', () => {
  it('shows a credit line next to the not-affiliated notice and in the README', () => {
    expect(ICON_CREDIT).toBe('Item and gem icons © Grinding Gear Games');
    expect(shell).toContain('<span>{GGG_NOTICE}</span>');
    expect(shell).toContain('<span>{ICON_CREDIT}</span>');
    expect(readme).toContain('Item and gem icons');
  });
  it('tells the project map the icons ship, and keeps AGENTS.md under 7,000 characters', () => {
    expect(agents).not.toContain('local personal builds only');
    expect(agents).toContain('data/icons/items');
    expect(agents.replace(/\r?\n/g, '\r\n').length).toBeLessThan(7000);
  });
});
