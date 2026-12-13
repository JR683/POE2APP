// REC3b: the Weakest Gear Slots headings: the slot with a colon in bold bright gold, underlined, and the item name in slightly darker gold, underlined.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from './defence/pack';
import type { GearItem } from './gear';
import { RecommendationsView } from './RecommendationsPage';
import type { RecCharacter } from './recommendations';
import css from './styles.css?raw';

const noop = () => undefined;
const gearItem = (slot: string, name: string, lines: string[]): GearItem => ({ slot, name, base: name, rarity: 'RARE', quality: 0, itemLevel: 80, armour: 0, evasion: 0, energyShield: 0, ward: 0, runes: [], corrupted: false, lines: lines.map((text) => ({ text, kind: 'explicit' })) }) as unknown as GearItem;
const character = { ...(rolow as unknown as RecCharacter), level: 80, gear: [gearItem('Ring 1', 'Bare Ring', ['+12 to Dexterity']), gearItem('Helmet', 'Brimmed Helm of the Lizard', ['+12 to Strength'])] };

describe('REC3b weakest gear headings', () => {
  it('shows the slot with a colon in bold bright gold, underlined, and the item name in slightly darker gold, underlined', () => {
    const h = renderToStaticMarkup(createElement(RecommendationsView, { character, pack: loadPack(JSON.parse(raw10)), set: null, advice: null, pick: null, query: '', onPick: noop, onQuery: noop }));
    expect(h).toContain('Weakest Gear Slots');
    expect(h).toContain('<b class="rec-wslot">Ring 1:</b> <span class="rec-witem">Bare Ring</span>');
    expect(h).toContain('<b class="rec-wslot">Helmet:</b> <span class="rec-witem">Brimmed Helm of the Lizard</span>');
    expect(h).not.toContain('<b>Ring 1</b>');
    expect(css).toContain('.rec-wslot { font-weight: 700; color: var(--gold-hi); text-decoration: underline');
    expect(css).toContain('.rec-witem { color: var(--gold); text-decoration: underline');
  });
});
