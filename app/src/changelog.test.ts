import { describe, expect, it } from 'vitest';
import { parseChangelog } from './changelog';

const SAMPLE = `# Changelog

## [Unreleased]

### Added
- Something new.

## [0.1.0] - 2026-12-08

### Added
- App skeleton.
- What's new view.

### Fixed
- Nothing yet.
`;

describe('parseChangelog', () => {
  it('reads versions, dates, sections and items', () => {
    const entries = parseChangelog(SAMPLE);
    expect(entries.map((e) => e.version)).toEqual(['Unreleased', '0.1.0']);
    expect(entries[0].date).toBe('');
    expect(entries[1].date).toBe('2026-12-08');
    expect(entries[1].sections.map((s) => s.heading)).toEqual(['Added', 'Fixed']);
    expect(entries[1].sections[0].items).toEqual(['App skeleton.', "What's new view."]);
  });

  it('returns an empty list for text with no versions', () => {
    expect(parseChangelog('hello')).toEqual([]);
  });
});
