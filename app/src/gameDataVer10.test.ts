// VER10: patch numbers with five parts, such as RePoE's 1.0.0.2.4, are read as a patch.
import { describe, expect, it } from 'vitest';
import { comparePatch, guardReason, parseCurrentPatch, parseExportVersion, patchStatus } from './gameDataLib';

describe('VER10 five-part patch numbers', () => {
  it('reads the export version and the live patch with five parts', () => {
    expect(parseExportVersion('1.0.0.2.4\n')).toBe('1.0.0.2.4');
    expect(parseExportVersion('0.5.5.10\n')).toBe('0.5.5.10');
    expect(parseCurrentPatch({ games: { poe2: '1.0.0.2.4' } })).toBe('1.0.0.2.4');
  });
  it('allows a newer five-part patch to replace an older saved one', () => {
    expect(comparePatch('1.0.0.2.4', '1.0.0')).toBe(1);
    expect(comparePatch('1.0.0.2.4', '1.0.0.2.10')).toBe(-1);
    expect(guardReason({ patch: '1.0.0', bases: 1800 }, { patch: '1.0.0.2.4', bases: 1800 })).toBeNull();
    expect(guardReason({ patch: '1.0.0.2.4', bases: 1800 }, { patch: '1.0.0', bases: 1800 })).toBe('older patch 1.0.0');
    expect([patchStatus('1.0.0.2.4', '1.0.0.2.4'), patchStatus('1.0.0', '1.0.0.2.4')]).toEqual(['current', 'older']);
  });
  it('still rejects text that is not a patch number', () => {
    for (const bad of ['latest', '1', '1..2', '1.0.0.2.4.5.6.7', 'v1.0.0', '1.0.0-beta']) expect(parseExportVersion(bad)).toBeNull();
    expect(parseExportVersion('1.0.0.2.4.5.6')).toBeNull();
    expect(parseCurrentPatch({ games: { poe2: 'latest' } })).toBeNull();
    expect(parseCurrentPatch({ games: { poe2: 10 } })).toBeNull();
  });
});
