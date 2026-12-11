import { describe, expect, it } from 'vitest';
import checkScript from '../scripts/check-gems.mjs?raw';
import { diffGems } from './gemDataLib';
import type { GemData } from './gemDataLib';

const GEMS = [{ id: 'G/A', name: 'Alpha' }, { id: 'G/B', name: 'Beta' }, { id: 'G/C', name: 'Gamma' }];

describe('gem re-check (O6b2)', () => {
  it('diffs two gem files by fingerprint', () => {
    const before = { gems: GEMS, prints: { 'G/A': 'a1', 'G/B': 'b1', 'G/C': 'c1' } } as unknown as GemData;
    const after = { gems: [...GEMS.slice(1), { id: 'G/D', name: 'Delta' }], prints: { 'G/B': 'b2', 'G/C': 'c1', 'G/D': 'd1' } } as unknown as GemData;
    expect(diffGems(before, after)).toEqual({ added: ['Delta'], removed: ['Alpha'], changed: ['Beta'] });
    expect(diffGems(after, after)).toEqual({ added: [], removed: [], changed: [] });
  });
  it('the re-check script never goes online', () => {
    expect(checkScript).not.toContain('fetch(');
    expect(checkScript).not.toContain('http');
    expect(checkScript).toContain('gems-report.json');
  });
  it('the script exits 1 only for broken rules or vanished stats', () => {
    expect(checkScript).toContain('if (errors.length || vanished.length) process.exit(1);');
    expect(checkScript).toContain('rulesFor(rulesRaw, gems.dataPatch)');
  });
});
