import { describe, expect, it } from 'vitest';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import rawIndex from '../../../data/mechanics/index.json?raw';
import swSrc from '../../vite-plugin-release.ts?raw';
import accuracySrc from './accuracy.ts?raw';
import packLoaderSrc from './packLoader.ts?raw';
import { loadPack } from './pack';
import { checkIndex, defaultPack, loadPacks } from './packLoader';
import type { FetchLike } from './packLoader';

const one = loadPack(JSON.parse(raw10));

describe('packLoader', () => {
  const files: Record<string, string> = { 'index.json': rawIndex, 'poe2-1.0.0.json': raw10, 'poe2-0.5-ea.json': raw05 };
  const calls: Array<{ url: string; init?: { cache?: string } }> = [];
  const fake = (over: Record<string, { ok: boolean; status?: number; text?: string }> = {}): FetchLike => async (url, init) => {
    calls.push({ url, init });
    const name = url.replace(/^mechanics\//, '').replace(/\?ts=\d+$/, '');
    const o = over[name] ?? { ok: name in files, status: name in files ? 200 : 404, text: files[name] };
    return { ok: o.ok, status: o.status, json: async () => JSON.parse(o.text ?? files[name]) };
  };
  it('loads every pack in the list, fresh from the network, and picks the default', async () => {
    calls.length = 0;
    const set = await loadPacks(fake(), () => 42);
    expect(set.errors).toEqual([]);
    expect(set.packs.map((p) => [p.id, p.label, p.isDefault])).toEqual([['poe2-1.0.0', '1.0 (current)', true], ['poe2-0.5-ea', '0.5 early access', false]]);
    expect(defaultPack(set)?.pack.patch).toBe(one.patch);
    expect(calls.map((c) => c.url)).toEqual(['mechanics/index.json?ts=42', 'mechanics/poe2-1.0.0.json?ts=42', 'mechanics/poe2-0.5-ea.json?ts=42']);
    expect(calls.every((c) => c.init?.cache === 'no-store')).toBe(true);
  });
  it('keeps going when one pack fails and says so in plain words', async () => {
    const set = await loadPacks(fake({ 'poe2-0.5-ea.json': { ok: false, status: 404 } }));
    expect(set.packs.map((p) => p.id)).toEqual(['poe2-1.0.0']);
    expect(set.errors).toEqual(['Rule pack "0.5 early access" was not used: poe2-0.5-ea.json could not be loaded (status 404)']);
    const bad = await loadPacks(fake({ 'poe2-1.0.0.json': { ok: true, text: '{"schema":1}' } }));
    expect(bad.packs.map((p) => p.id)).toEqual(['poe2-0.5-ea']);
    expect(bad.errors[0]).toContain('Rule pack "1.0 (current)" was not used: Mechanics pack is not valid');
    expect(defaultPack(bad)?.id).toBe('poe2-0.5-ea');
    const none = await loadPacks(fake({ 'index.json': { ok: false, status: 500 } }));
    expect(none.packs).toEqual([]);
    expect(none.errors[0]).toContain('The list of rule packs could not be read');
    expect(defaultPack(none)).toBeNull();
  });
  it('checks the pack list: plain file names only, no duplicates, first one is the default when none is marked', () => {
    const good = checkIndex(JSON.parse(rawIndex));
    expect(good.errors).toEqual([]);
    const p = (o: object) => ({ id: 'poe2-x', file: 'x.json', label: 'X', ...o });
    expect(checkIndex({ schema: 1, packs: [p({ file: '../x.json' }), p({ file: 'sub/x.json' }), p({ file: 'index.json' }), p({ id: 'x' }), p({ label: '' })] }).choices).toEqual([]);
    const two = checkIndex({ schema: 1, packs: [p({}), p({ file: 'y.json' }), p({ id: 'poe2-y', file: 'y.json', default: true })] });
    expect(two.errors).toEqual(['The pack list names poe2-x twice.']);
    expect(two.choices.map((c) => [c.id, c.isDefault])).toEqual([['poe2-x', false], ['poe2-y', true]]);
    expect(checkIndex({ schema: 1, packs: [p({}), p({ id: 'poe2-z' })] }).choices.map((c) => c.isDefault)).toEqual([true, false]);
    expect(checkIndex({ nope: 1 }).errors).toHaveLength(1);
  });
  it('is fetched the way the game data is: the service worker leaves /mechanics/ alone, and no patch name is in the code', () => {
    expect(swSrc).toMatch(/includes\('\/game\/'\)[^\n]*includes\('\/mechanics\/'\)\) return;/);
    for (const src of [accuracySrc, packLoaderSrc]) {
      expect(src).not.toMatch(/['"`]\d+\.\d+(\.\d+)?['"`]/);
      expect(src).not.toMatch(/poe2-\d/);
    }
  });
});
