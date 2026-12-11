import { describe, expect, it } from 'vitest';
import deploy from '../../../.github/workflows/deploy.yml?raw';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import verifiedRaw from '../../../data/gems/verified.json?raw';
import swSrc from '../../vite-plugin-release.ts?raw';
import loaderSrc from './gemLoader.ts?raw';
import { GEM_FILES, loadGemSet, parseGemSkills } from './gemLoader';
import type { GemFetch } from './gemLoader';

const STAMP = { schema: 1, source: 's', commit: 'c', gemsCommit: 'g', dataPatch: '0.5.5.10', fetchedAt: '2026-12-10T00:00:00Z', fingerprint: 'f' };
const SKILL = { effect: 'IceNovaPlayer', name: 'Ice Nova', types: ['Spell'], castTime: 1, levels: {}, sets: [{ label: 'Ice Nova', flags: ['area'], stats: [] }] };
const GEMS = { ...STAMP, counts: { gems: 0, supports: 0, skills: 1 }, gems: [], supports: [], prints: {} };
const FILES: Record<string, string> = { [GEM_FILES.gems]: JSON.stringify(GEMS), [GEM_FILES.skills]: JSON.stringify({ ...STAMP, skills: [SKILL, { name: 'broken' }] }), [GEM_FILES.rules]: rulesRaw, [GEM_FILES.verified]: verifiedRaw };
const calls: { url: string; cache?: string }[] = [];
const fake = (over: Record<string, string | number> = {}): GemFetch => async (url, init) => {
  calls.push({ url, cache: init?.cache });
  const name = url.replace(/\?ts=\d+$/, '');
  const o = name in over ? over[name] : FILES[name];
  return typeof o === 'number' ? { ok: false, status: o, text: async () => '' } : { ok: true, status: 200, text: async () => o };
};

describe('gem loader (O6c)', () => {
  it('loads the four gem files fresh from our own site and picks the rules for the data patch', async () => {
    calls.length = 0;
    const set = await loadGemSet(fake(), () => 7);
    expect(set.errors).toEqual([]);
    expect(calls).toEqual(Object.values(GEM_FILES).map((f) => ({ url: f + '?ts=7', cache: 'no-store' })));
    expect(set.skills?.skills.map((s) => s.name)).toEqual(['Ice Nova']);
    expect(set.gems?.dataPatch).toBe('0.5.5.10');
    expect(set.rules.length).toBeGreaterThan(15);
    expect(set.verified).toEqual([]);
  });
  it('says in plain words what could not be used and keeps the rest', async () => {
    const set = await loadGemSet(fake({ [GEM_FILES.gems]: 404, [GEM_FILES.rules]: '{"schema":2}' }), () => 1);
    expect(set.gems).toBeNull();
    expect(set.rules).toEqual([]);
    expect(set.skills?.skills).toHaveLength(1);
    expect(set.errors).toEqual(['game/gems.json could not be loaded (status 404)', 'gems/gem-rules.json was not used: schema must be 1']);
    expect((await loadGemSet(fake({ [GEM_FILES.verified]: 'nope' }))).errors).toEqual(['gems/verified.json is not valid JSON']);
  });
  it('parses gem-skills.json or gives null', () => {
    expect(parseGemSkills('{}')).toBeNull();
    expect(parseGemSkills('nope')).toBeNull();
    expect(parseGemSkills(JSON.stringify({ ...STAMP, skills: [SKILL] }))?.skills).toHaveLength(1);
  });
  it('the service worker never caches /gems/, the deploy re-checks the gems, and no patch is in the code', () => {
    expect(swSrc).toMatch(/includes\('\/game\/'\)[^\n]*includes\('\/gems\/'\)[^\n]*includes\('\/mechanics\/'\)\) return;/);
    expect(deploy).toContain('run: node scripts/check-gems.mjs');
    expect(deploy.indexOf('scripts/check-gems.mjs')).toBeGreaterThan(deploy.indexOf('scripts/fetch-game-data.mjs'));
    expect(loaderSrc).not.toMatch(/['"`]\d+\.\d+(\.\d+)?['"`]/);
    expect(loaderSrc).not.toContain('http');
  });
});
