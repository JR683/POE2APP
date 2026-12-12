// D4: Stun Threshold and Ailment Threshold from the 1.0 pack, the worn gear lines.
import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './pack';
import { gearThresholdMods, isThresholdLine, thresholdLine, thresholds } from './stunDefence';
import type { GearItem } from '../gear';

const pack = loadPack(JSON.parse(raw10));
const item = (slot: string, lines: string[]): GearItem => ({ slot, name: slot, base: slot, rarity: 'RARE', quality: 0, itemLevel: 80, armour: 0, evasion: 0, energyShield: 0, ward: 0, runes: [], corrupted: false, lines: lines.map((text) => ({ text, kind: 'explicit' })) }) as unknown as GearItem;

describe('D4 threshold lines', () => {
  it('reads flat and percent Stun and Ailment Threshold lines and ignores the rest', () => {
    expect(thresholdLine('+12 to Stun Threshold')).toEqual({ stunFlat: 12 });
    expect(thresholdLine('+40 to Stun and Ailment Threshold (implicit)')).toEqual({ stunFlat: 40, ailFlat: 40 });
    expect(thresholdLine('25% increased Stun Threshold')).toEqual({ stunInc: 25 });
    expect(thresholdLine('10% reduced Stun Threshold')).toEqual({ stunInc: -10 });
    expect(thresholdLine('30% increased Elemental Ailment Threshold')).toEqual({ ailInc: 30 });
    expect(isThresholdLine('+60 to maximum Life')).toBe(false);
  });
  it('sums the worn gear and leaves flasks and charms out', () => {
    const m = gearThresholdMods([item('Belt', ['+50 to Stun Threshold', '20% increased Stun Threshold']), item('Amulet', ['+30 to Stun and Ailment Threshold']), item('Flask 1', ['+99 to Stun Threshold'])]);
    expect([m.stunFlat, m.stunInc, m.ailFlat, m.lines.length]).toEqual([80, 20, 30, 3]);
  });
});

describe('D4 thresholds', () => {
  it('uses Life for the Stun Threshold and half Life for the Ailment Threshold, plus gear', () => {
    const t = thresholds(1889, gearThresholdMods([]), pack)!;
    expect([t.stunBase, t.stun, t.ailmentBase, t.ailment]).toEqual([1889, 1889, 944.5, 944.5]);
    const g = thresholds(1000, gearThresholdMods([item('Belt', ['+100 to Stun Threshold', '50% increased Stun Threshold'])]), pack)!;
    expect(g.stun).toBe(1650);
    expect(thresholds(0, gearThresholdMods([]), pack)).toBeNull();
  });
  it('carries the pack values for heavy stun, freeze, shock and chill', () => {
    const t = thresholds(1000, gearThresholdMods([]), pack)!;
    expect(t.heavyStun).toEqual({ scale: 0.65, sec: 3 });
    expect(t.freeze).toEqual({ scale: 2, sec: 2 });
    expect(t.shock).toEqual({ perFactor: 25, takenIncPct: 20, sec: 4 });
    expect(t.chill).toEqual({ minPct: 30, maxPct: 50 });
  });
});
