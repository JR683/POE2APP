// DEPLOYFIX1: the GitHub deploy copies the live Path of Building 2 export into data/game before it runs the tests, and that export is the 1.0 one; a PC may still hold the 0.5 copy. These checks keep the two DX5 tests from depending on which copy is loaded.
import { describe, expect, it } from 'vitest';
import ailmentTest from './ailment.test.ts?raw';
import dotCardTest from './dotCard.test.ts?raw';

describe('DEPLOYFIX1: tests that read the Path of Building constants', () => {
  it('ailment.test.ts checks the differences on fixed 0.5 and 1.0 numbers, and the loaded numbers against themselves', () => {
    expect(ailmentTest).toContain('differs(ailmentRules(P10), OLD05)');
    expect(ailmentTest).toContain('differs(ailmentRules(P10), NEW10)');
    expect(ailmentTest).toContain('gap(ailmentRules(P10), g)');
    expect(ailmentTest).not.toContain('differs(ailmentRules(P05), C.game)');
  });
  it('dotCard.test.ts draws the box from fixed numbers unless a test passes the loaded ones', () => {
    expect(dotCardTest).toContain('consts: Record<string, number> = OLD05');
    expect(dotCardTest).toContain('card(SETA, P10, NEW10)');
    expect(dotCardTest).toContain('card(SETA, P10, g)');
    expect(dotCardTest).not.toContain('pack, consts: C.game }');
  });
});
