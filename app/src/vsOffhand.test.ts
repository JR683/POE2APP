import { describe, expect, it } from 'vitest';
import { blockNext, blockOf } from './vsOffhand';
import { FOCUS, QUIVER, SHIELD, archer, bases, cmp, mercy, rolow } from './vsOffhand.fixture';

describe('VS2 block chance', () => {
  it('keeps the base block of shields from the game data, and works out block from the header first, then the base and its lines', () => {
    expect(bases.find((b) => b.name === 'Runemastered Glacial Fortress')?.block).toBe(26);
    expect('block' in bases.find((b) => b.name === 'Woven Focus')!).toBe(false);
    const g = bases.find((b) => b.name === 'Runemastered Glacial Fortress');
    expect([blockOf(g, ['10% increased Block chance']), blockOf(g, [], '30% (augmented)'), blockOf(bases.find((b) => b.name === 'Woven Focus'), []), blockOf(bases.find((b) => b.name === 'Painted Tower Shield'), [])]).toEqual([28, 30, 0, null]);
    expect([blockNext(28, 28, 30, 50), blockNext(28, 28, 0, 50), blockNext(28, null, 30, 50), blockNext(60, 28, 40, 50)]).toEqual([30, 0, null, 60]);
  });
});

describe('VS2 shield, focus and quiver cards', () => {
  it('compares a shield with the off hand of the main skill set: block, skills and the defence numbers', () => {
    const r = cmp(SHIELD);
    expect(r.kind).toBe('ok');
    const o = r.options[0];
    expect([o.slot, o.worn?.name, o.offhand?.place, o.offhand?.block]).toEqual(['Weapon 2 Swap', 'Nightfall', 'off hand, weapon set 2', { now: 28, next: 30 }]);
    expect(o.offhand?.skills).toEqual({ now: ['Raise Shield', 'Soaring Midnight'], next: ['Raise Shield'] });
    expect(o.verdict.text).toContain('Block chance goes from 28% to 30%.');
    expect(o.verdict.text).toContain('You also lose Soaring Midnight.');
    expect(o.lines.filter((l) => l.note?.startsWith('in the')).map((l) => [l.line, l.note])).toEqual([['Grants Skill: Level 18 Soaring Midnight', 'in the Skills from this slot tile'], ['18% increased Block chance', 'in the Block chance tile'], ['Grants Skill: Raise Shield', 'in the Skills from this slot tile']]);
  });
  it('says a focus and a shield share the off hand, and that a focus loses all block', () => {
    const o = cmp(FOCUS).options[0];
    expect([o.offhand?.note, o.offhand?.block?.next, o.verdict.tone]).toEqual(['A focus and a shield share the off hand.', 0, 'worse']);
    expect(o.verdict.text).toContain('You lose all block (28% now).');
  });
  it('compares a quiver only for a bow build, and adds its damage to attacks to the bow', () => {
    const no = cmp(QUIVER);
    expect([no.kind, no.reason]).toEqual(['not-supported', 'Your main weapon is not a bow, so this quiver would not be worn. Import a bow build to compare its life and resistance lines and its added damage to attacks.']);
    const o = cmp(QUIVER, archer).options[0];
    expect([o.worn?.name, o.offhand?.block]).toEqual(['Old Quiver', null]);
    const b = o.offhand!.bow!;
    expect(b.next - b.now).toBeCloseTo(2 * b.rate, 5);
    expect(o.verdict.text).toContain('Added damage to attacks: about +');
    expect(o.lines.find((l) => l.line.startsWith('Adds 3 to 5 Fire'))?.note).toBe('in the Bow damage a second tile');
  });
  it('refuses an off-hand item next to a two-handed weapon', () => {
    const club = { ...mercy, base: 'Felled Greatclub' };
    expect(cmp(SHIELD, { ...rolow, offence: { weaponSet: 2, weapon: club } }).reason).toContain('takes both hands');
  });
});
