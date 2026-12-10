import { describe, expect, it } from 'vitest';
import deploy from '../../.github/workflows/deploy.yml?raw';
import pkg from '../package.json';
import script from '../scripts/fetch-tree-art.mjs?raw';
import { ART_CREDIT } from './backgroundLib';
import { ART_OUTPUTS, ART_SOURCES, CIRCLE_WIDTH, TREE_ART_CREDIT, alphaBox, artIsFresh, artSizeProblem, frameSheet, parseArtStamp, treeArtUrl } from './treeArtLib';
import { TREE_EXPORT_BASE } from './treeDataLib';
import { GGG_NOTICE } from './version';

const STAMP = { schema: 1, commit: 'abc123', fetchedAt: '2026-12-10T00:00:00.000Z', bytes: { icons: 10, circle: 5 }, frameSheetH: 542, circleBox: [20, 20, 1960, 1960], circleW: 1024 };

describe('treeArtLib', () => {
  it('names the source sheets and the four output files', () => {
    expect([...ART_SOURCES]).toEqual(['skills.webp', 'skills-disabled.webp', 'frame.webp', 'jewel.webp', 'group-background.webp']);
    expect([...ART_OUTPUTS]).toEqual(['icons', 'icons-off', 'frames', 'circle']);
    expect(CIRCLE_WIDTH).toBe(1024);
    expect(treeArtUrl('frame.webp')).toBe(TREE_EXPORT_BASE + 'assets/frame.webp');
  });

  it('finds the box around the visible pixels', () => {
    const w = 5, h = 4, data = new Uint8Array(w * h * 4);
    data[(1 * w + 2) * 4 + 3] = 9;
    data[(2 * w + 3) * 4 + 3] = 255;
    expect(alphaBox(data, w, h, 4)).toEqual({ left: 2, top: 1, width: 2, height: 2 });
    data[(0 * w + 0) * 4 + 3] = 1;
    expect(alphaBox(data, w, h, 4)).toEqual({ left: 0, top: 0, width: 4, height: 3 });
  });

  it('returns no box for an empty image or one without an alpha channel', () => {
    expect(alphaBox(new Uint8Array(4 * 4 * 4), 4, 4, 4)).toBeNull();
    expect(alphaBox(new Uint8Array(4 * 4 * 3), 4, 4, 3)).toBeNull();
  });

  it('joins the jewel sheet below the frame sheet', () => {
    expect(frameSheet({ width: 583, height: 542 }, { width: 376, height: 376 })).toEqual({ width: 583, height: 918, jewelTop: 542 });
    expect(frameSheet({ width: 100, height: 50 }, { width: 120, height: 10 })).toEqual({ width: 120, height: 60, jewelTop: 50 });
  });

  it('flags files that are far too small or too large', () => {
    expect(artSizeProblem('icons', 348330)).toBeNull();
    expect(artSizeProblem('circle', 12)).toContain('circle');
    expect(artSizeProblem('icons', 9_000_000)).toContain('too large');
  });

  it('reads a saved art stamp and refuses a damaged one', () => {
    const ok = parseArtStamp(JSON.stringify(STAMP));
    expect(ok?.commit).toBe('abc123');
    expect(ok?.circleBox).toEqual([20, 20, 1960, 1960]);
    expect(ok?.bytes).toEqual({ icons: 10, circle: 5 });
    expect(parseArtStamp('not json')).toBeNull();
    expect(parseArtStamp(JSON.stringify({ ...STAMP, schema: 2 }))).toBeNull();
    expect(parseArtStamp(JSON.stringify({ ...STAMP, circleBox: [1, 2, 3] }))).toBeNull();
    expect(parseArtStamp(JSON.stringify({ ...STAMP, frameSheetH: 'x' }))).toBeNull();
    expect(parseArtStamp(JSON.stringify({ ...STAMP, commit: 5 }))?.commit).toBeNull();
  });

  it('keeps saved art only when the commit matches and all four files exist', () => {
    const stamp = parseArtStamp(JSON.stringify(STAMP));
    const all = [...ART_OUTPUTS] as string[];
    expect(artIsFresh(stamp, 'abc123', all)).toBe(true);
    expect(artIsFresh(stamp, 'zzz999', all)).toBe(false);
    expect(artIsFresh(stamp, null, all)).toBe(true);
    expect(artIsFresh(stamp, 'abc123', ['icons', 'circle'])).toBe(false);
    expect(artIsFresh(null, 'abc123', all)).toBe(false);
  });
});

describe('P08b wiring', () => {
  it('keeps the not-affiliated notice and the art credit', () => {
    expect(GGG_NOTICE).toContain("isn't affiliated with or endorsed by Grinding Gear Games");
    expect(TREE_ART_CREDIT).toBe('Passive tree art \u00a9 Grinding Gear Games');
    expect(ART_CREDIT).toContain('Grinding Gear Games');
  });

  it('pins sharp as a dev dependency only', () => {
    const dev = pkg.devDependencies as Record<string, string>;
    expect(dev.sharp).toMatch(/^\d+\.\d+\.\d+$/);
    expect((pkg.dependencies as Record<string, string>).sharp).toBeUndefined();
  });

  it('has the deploy workflow restore and rebuild the tree art', () => {
    for (const t of ['mkdir -p data/prices data/game data/game/tree', 'game/tree/art.json', 'game/tree/icons.webp', 'game/tree/icons-off.webp', 'game/tree/frames.webp', 'game/tree/circle.webp', 'node scripts/fetch-tree-art.mjs']) expect(deploy).toContain(t);
    expect(deploy.indexOf('node scripts/fetch-game-data.mjs')).toBeLessThan(deploy.indexOf('node scripts/fetch-tree-art.mjs'));
  });

  it('keeps the art script safe: dry run, temp files, no addresses of its own', () => {
    for (const t of ["'--dry'", "'--force'", 'renameSync', ".tmp'", "import('sharp')", 'treeArtUrl', 'User-Agent']) expect(script).toContain(t);
    expect(script).not.toMatch(/https?:\/\//);
  });
});
