// MS1b: the Show skill dropdown on the Main skill card: how the Offence tab draws with and without a pick, the weapon card,
// the cards that say not worked out yet, and the wiring.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from '../styles.css?raw';
import offenceSrc from '../OffenceView.tsx?raw';
import cardSrc from './MainPickCard.tsx?raw';
import type { GearItem } from '../gear';
import type { PackSet } from '../defence/packLoader';
import { OffenceBody } from '../OffenceView';
import type { Offence } from './skills';
import { BASES, INDEX, OFFENCE, PACK, SET, SKILL_DATA } from './other.fixture';

const SEISMIC = { name: 'Seismic Cry', level: 11, source: null };
const pack: PackSet = {
  packs: [{ id: PACK.id, file: 'p.json', label: '1.0', isDefault: true, patch: PACK.patch, pack: PACK }],
  errors: [],
};
const game = { bases: BASES, index: INDEX, skills: SKILL_DATA, gems: SET };
const DPS = {
  TotalDPS: 1000,
  CombinedDPS: 1000,
  AverageDamage: 500,
  Speed: 2,
  CritChance: 10,
  CritMultiplier: 2,
};
function body(o: Offence, initialMain: typeof SEISMIC | null, gear?: GearItem[]): string {
  return renderToStaticMarkup(
    createElement(OffenceBody, { character: { offence: o, gear }, set: pack, game, initialMain }),
  );
}
function gearOf(slot: string, name: string): GearItem {
  return {
    slot,
    name,
    base: 'Flanged Mace',
    rarity: 'UNIQUE',
    quality: 0,
    lines: [{ text: '10% increased Attack Speed', kind: 'other' }],
  } as unknown as GearItem;
}

describe('MS1: drawn on the Offence tab', () => {
  it('without a pick: the dropdown lists every group, the main card is as before, no note', () => {
    const h = body(OFFENCE, null);
    expect(h).toContain('<label for="ms-skill">Show skill</label>');
    expect(h).toContain('Forge Hammer (level 10, main in Path of Building)');
    expect(h).toContain('Blasphemy (level 14)');
    expect(h).toContain('Main skill: Forge Hammer');
    expect(h).toContain('(weapon set 2, the set Forge Hammer is only switched on in)');
    expect(h).not.toContain('ms-dim');
    expect(h).not.toContain('(picked here)');
    expect(h).toContain('<h3>Where the damage comes from</h3>');
  });
  it('with a warcry picked: the main card is dimmed with the note and the Back button, and the cards say not worked out yet', () => {
    const h = body({ ...OFFENCE, stats: DPS } as Offence, SEISMIC);
    expect(h).toContain('Main skill: Forge Hammer');
    expect(h).toContain('tiles off-tiles ms-dim');
    expect(h).toContain(
      'Showing <b>Seismic Cry</b> (picked here). Path of Building&#x27;s main skill is Forge Hammer.',
    );
    expect(h).toContain('Back to Forge Hammer');
    expect(h).toContain('(weapon set 2, the set Seismic Cry uses)');
    expect(h).toContain('Seismic Cry: not worked out yet');
    expect(h).toContain('it is a warcry');
    expect(h).not.toContain('<h3>Where the damage comes from</h3>');
  });
  it('with a saved skill the import no longer has: Path of Building main skill and one line saying so', () => {
    const h = body(OFFENCE, { name: 'Sunder', level: 5, source: null });
    expect(h).toContain(
      'Your saved skill Sunder is not in this import, so Forge Hammer, the main skill in Path of Building, is shown.',
    );
    expect(h).not.toContain('ms-dim');
    expect(h).toContain('Main skill: Forge Hammer');
  });
  it('a skill picked from the other weapon set shows that set and its weapon on the weapon card', () => {
    const one = { ...OFFENCE.groups[2], set1: true, set2: false };
    const o = { ...OFFENCE, groups: [OFFENCE.groups[0], OFFENCE.groups[1], one] } as unknown as Offence;
    const h = body(o, SEISMIC, [gearOf('Weapon 1', 'First Mace')]);
    expect(h).toContain('Weapon: First Mace');
    expect(h).toContain('(weapon set 1, the set Seismic Cry uses)');
  });
});

describe('MS1: wiring and styling', () => {
  it('the tab uses the picker, the card is named so Windows cannot mix it up, and the styles exist', () => {
    expect(offenceSrc).toContain(
      "import MainPickCard, { PickNote, PickedCard } from './offence/MainPickCard';",
    );
    expect(offenceSrc).toContain('<MainPickCard choices={choices}');
    expect(offenceSrc).toContain('saveMainPick(next)');
    expect(cardSrc).toContain('className="ms-sel"');
    for (const s of ['.def .ms-head', '.def .ms-sel', '.def .ms-note', '.def .ms-dim', '.def .ms-h3'])
      expect(css).toContain(s);
  });
});
