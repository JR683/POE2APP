// M2: the deploy workflow hides no failure. Data steps fall back to the restored copy with a warning, and the tests run on every run.
import { describe, expect, it } from 'vitest';
import deploy from '../../.github/workflows/deploy.yml?raw';

const d = deploy.split(String.fromCharCode(13)).join(''); // Primaris checks files out with CRLF
const step = (from: string, to: string): string => d.slice(d.indexOf(from), d.indexOf(to, d.indexOf(from) + from.length));

describe('M2 deploy workflow', () => {
  it('keeps one continue-on-error: the price fetch on pushes and manual runs, never a blind true', () => {
    expect(d).not.toContain('continue-on-error: true');
    expect(d.split('continue-on-error:').length - 1).toBe(1);
    expect(d).toContain("continue-on-error: ${{ github.event_name != 'schedule' }}");
  });
  it('runs the full test suite on every run, the hourly one too, after the data steps and before the build', () => {
    expect(d).toContain('run: npm run test:run');
    expect(d).not.toContain("if: github.event_name == 'push'");
    expect(d.indexOf('npm run test:run')).toBeGreaterThan(d.indexOf('node scripts/fetch-tree-art.mjs'));
    expect(d.indexOf('npm run test:run')).toBeLessThan(d.indexOf('run: npm run build'));
  });
  it('game data falls back to the restored copy with a warning, and stops the job when there is none', () => {
    const g = step('name: Fetch game data', 'check-gems');
    expect(g).toContain('if node scripts/fetch-game-data.mjs; then exit 0; fi');
    for (const f of ['bases.json', 'tree.json', 'skills.json', 'gems.json', 'gem-skills.json']) expect(g).toContain(f);
    expect(g).toContain('::error::The game data fetch failed and there is no published');
    expect(g).toContain('::warning::The game data fetch failed; the last published game data is used.');
    expect(g).toContain('POE2APP_CONTACT');
  });
  it('tree art and the price restore warn instead of hiding, and check-gems stops the job', () => {
    const t = step('name: Build the passive tree art', 'npm run test:run');
    expect(t).toContain('if node scripts/fetch-tree-art.mjs; then exit 0; fi');
    expect(t).toContain('::warning::The tree art build failed; the last published art is used.');
    expect(step('Restore last published data', 'Fetch poe.ninja prices')).toContain('::warning::The published price index could not be read');
    expect(step('run: node scripts/check-gems.mjs', 'name: Build the passive tree art')).not.toContain('continue-on-error');
  });
});
