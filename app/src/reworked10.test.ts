// UNIQ10: Redblade Banner and The Fallen Formation are on the list of uniques that patch 1.0.0 reworked.
import { describe, expect, it } from 'vitest';
import file from '../../data/patch/reworked-uniques.json?raw';
import { parseReworked, reworkedHit } from './reworkedLib';

const list = parseReworked(file);

describe('UNIQ10 reworked uniques added to the list', () => {
  it('matches Redblade Banner and The Fallen Formation as reworked in 1.0.0, not renamed', () => {
    for (const name of ['Redblade Banner', 'The Fallen Formation']) {
      expect(reworkedHit(list, name)).toEqual({ patch: '1.0.0', oldName: null, newName: null });
    }
  });
  it('lists no name twice and keeps the four renames', () => {
    expect(new Set(list!.names).size).toBe(list!.names.length);
    expect(Object.keys(list!.renamed)).toHaveLength(4);
  });
});
