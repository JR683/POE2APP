// D4b: the Ailment and Stun Defence card on the Defence tab, and the Item Compare counted-notes lists.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw05 from '../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import cahon from './defence/__fixtures__/cahon-invoker-72.json';
import type { CharacterLike } from './defence/view';
import type { GearItem } from './gear';
import { DefenceBody } from './DefenceView';
import { DEFAULT_DEFENCE } from './defenceUi';
import { StunAilmentCard } from './StunAilmentCard';
import { DEF_COUNTED_NOTES, DEF_NOT_COUNTED } from './itemVsDefence';

const one = loadPack(JSON.parse(raw10));
const ea = loadPack(JSON.parse(raw05));
const set: PackSet = {
  packs: [
    { id: one.id, file: one.id + '.json', label: '1.0 (current)', isDefault: true, patch: one.patch, pack: one },
    { id: ea.id, file: ea.id + '.json', label: '0.5 early access', isDefault: false, patch: ea.patch, pack: ea },
  ],
  errors: [],
};
const belt = [{ slot: 'Belt', name: 'Belt', base: 'Belt', rarity: 'RARE', quality: 0, itemLevel: 80, armour: 0, evasion: 0, energyShield: 0, ward: 0, runes: [], corrupted: false, lines: [{ text: '+100 to Stun Threshold', kind: 'explicit' }, { text: '50% increased Stun Threshold', kind: 'explicit' }, { text: '+30 to Stun and Ailment Threshold', kind: 'explicit' }] }] as unknown as GearItem[];
const body = (character: CharacterLike | null, packs: PackSet | null = set): string => renderToStaticMarkup(createElement(DefenceBody, { character, set: packs, settings: DEFAULT_DEFENCE, onChange: () => undefined }));
const withGear = (c: object) => ({ ...c, gear: belt }) as unknown as CharacterLike;

describe('D4b Ailment and Stun Defence card', () => {
  it('shows the rolow thresholds with the gear breakdown and the pack notes', () => {
    const h = body(withGear(rolow));
    expect(h).toContain('Ailment and Stun Defence');
    expect(h).toContain('<td class="r def-big">3,029</td><td>Base 1,889 (1 x 1,889 Life), gear +130 flat, +50% increased</td>');
    expect(h).toContain('<td class="r def-big">975</td><td>Base 945 (0.5 x 1,889 Life), gear +30 flat, 0% increased</td>');
    expect(h).toContain('Gear lines used: +100 to Stun Threshold; 50% increased Stun Threshold; +30 to Stun and Ailment Threshold.');
    for (const s of ['Heavy Stun:', 'heavy stun lasts 3 s', 'Freeze:', 'lasts 2 s on you. Your Cold resistance is 75%', 'Chill:', '30% to 50%', 'Shock:', 'takes 20% increased damage for 4 s', 'Ignite:', 'Bleed skips Energy Shield.', 'Poison skips Energy Shield.', 'socketed jewels and the passive tree']) expect(h).toContain(s);
    expect(h).toContain('The pack gives no lower chance below which a stun is ignored, so none is shown.');
  });
  it('shows the cahon thresholds, and says when no threshold lines are worn', () => {
    expect(body(withGear(cahon))).toContain('<td class="r def-big">2,310</td>');
    const h = body(cahon as unknown as CharacterLike);
    expect(h).toContain('<td class="r def-big">1,410</td>');
    expect(h).toContain('No Stun or Ailment Threshold lines on your worn gear.');
  });
  it('keeps the Defence tab messages when no character or no pack is loaded', () => {
    expect(body(null)).toContain('Import your character on the Stats');
    expect(body(null)).not.toContain('Ailment and Stun Defence');
    expect(body(rolow as unknown as CharacterLike, null)).toContain('Loading the rule packs');
  });
  it('says so when the rule pack has no player threshold rule', () => {
    const bare = { ...one, rules: one.rules.filter((r) => r.id !== 'thresh.player_ailment') };
    const h = renderToStaticMarkup(createElement(StunAilmentCard, { character: rolow, pack: bare }));
    expect(h).toContain('This rule pack has no player threshold rule, so the thresholds are not worked out.');
  });
  it('lists stun threshold as worked out in both Item Compare counted-notes lists', () => {
    for (const list of [DEF_NOT_COUNTED, DEF_COUNTED_NOTES]) {
      expect(list.join('; ')).toContain('stun threshold lines (worked out)');
      expect(list.join('; ')).not.toContain('stun threshold, movement speed');
    }
  });
});
