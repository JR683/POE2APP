import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import DefenceVsCard from './DefenceVsCard';
import { trimBases } from './gameDataLib';
import type { LastItem } from './itemCheck';
import { parseItem } from './itemParser';
import { loadLastVs, saveLastVs } from './itemVsView';
import { LastItemBody } from './LastItem';
import type { Character } from './pobImport';

const one = loadPack(JSON.parse(raw10));
const set: PackSet = { packs: [{ id: one.id, file: `${one.id}.json`, label: '1.0', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const cls: [string, string][] = [['Runeforged Tasalian Greaves', 'Boots'], ['Gold Ring', 'Ring'], ['Tower Shield', 'Shield'], ['Iron Flask', 'Life Flask']];
const bases = trimBases(Object.fromEntries(cls.map(([name, c]) => [name, { domain: 'item', release_state: 'released', name, item_class: c, properties: {} }])));
const text = (c: string, base: string, mods: string[]) => `Item Class: ${c}\nRarity: Rare\nDread Track\n${base}\n--------\nItem Level: 82\n--------\n${mods.join('\n')}\n`;
const lines = (l: string[], rune = 0) => l.map((t, i) => ({ text: t, kind: i < rune ? 'rune' : 'explicit' }));
const gear = (slot: string, name: string, base: string, l: ReturnType<typeof lines>) =>
  ({ slot, name, base, rarity: 'RARE', quality: 20, itemLevel: 82, armour: null, evasion: null, energyShield: null, ward: null, runes: [], corrupted: false, lines: l });
const character = {
  level: 80, config: { enemyColdPen: 3, enemyFirePen: 3, enemyLightningPen: 3, enemyPhysicalDamage: 965 },
  defence: { Life: 1889, LifeUnreserved: 1889, LifeRecoverable: 1889, LifeRegenRecovery: 75.8, Mana: 890, ManaUnreserved: 890, ManaRegenRecovery: 35.6, EnergyShield: 1339, EnergyShieldRecoveryCap: 1339, EnergyShieldRegenRecovery: 0, Ward: 248, WardRegenRecovery: 12.4, Evasion: 2131, EvadeChance: 19, DeflectionRating: 0, DeflectChance: 0, Armour: 16977, PhysicalDamageReduction: 63, EffectiveBlockChance: 28, FireResist: 67, FireResistOverCap: 0, ColdResist: 75, ColdResistOverCap: 49, LightningResist: 57, LightningResistOverCap: 0, ChaosResist: 37, ChaosResistOverCap: 0 },
  defenceMods: [{ slot: 'Body Armour', item: 'Morior Invictus', line: '+10% of Armour also applies to Chaos Damage' }],
  gear: [
    gear('Boots', 'Loath Pace', 'Runeforged Pelt Leggings', lines(['+10 to Strength', '+18% to Fire Resistance', '35% increased Movement Speed', '+113 to maximum Mana', '+25% to Lightning Resistance', '+24% to Chaos Resistance'], 1)),
    gear('Ring 1', 'Glyph Knuckle', 'Sapphire Ring', lines(['+113 to maximum Life', '+19% to Cold Resistance'])),
    gear('Ring 2', 'Onslaught Coil', 'Gold Ring', lines(['+108 to maximum Life', '+14% to all Elemental Resistances'])),
  ],
} as unknown as Character;
const BOOTS = parseItem(text('Boots', 'Runeforged Tasalian Greaves', ['35% increased Movement Speed', '+96 to maximum Life', '+34% to Fire Resistance', '+29% to Cold Resistance', '+28 to maximum Mana']), bases);
const RING = parseItem(text('Rings', 'Gold Ring', ['+120 to maximum Life', '+40% to Lightning Resistance']), bases);
const card = (over: Partial<Parameters<typeof DefenceVsCard>[0]> = {}) => renderToStaticMarkup(createElement(DefenceVsCard, { item: BOOTS, bases, character, set, ...over }));
const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('Versus your build for armour and jewellery, and the Dashboard chip (P10i)', () => {
  it('renders the boots against Loath Pace: verdict, resistances, biggest hits and lines', () => {
    const h = card();
    expect(h).toContain('Defence engine');
    expect(h).toContain('<b>Loath Pace</b> (Runeforged Pelt Leggings) in the Boots slot');
    expect(h).toContain('verdict-skip');
    expect(h).toContain('Worse for your build');
    expect(h).toContain('0 \u2192 8');
    expect(h).toContain('Biggest hit you survive');
    expect(h.match(/<tr class="weak">/g)!.length).toBeGreaterThanOrEqual(3);
    expect(h).toMatch(/Lose<\/span> \+25% to Lightning Resistance<small class="muted"> from Loath Pace<\/small>/);
    expect(h).toContain('+10 to Strength<small class="muted"> from Loath Pace; runes can be moved');
    expect(h).toContain('Changes</span> +34% to Fire Resistance<small class="muted"> was +18% to Fire Resistance');
    expect(h).toContain('Same</span> 35% increased Movement Speed');
    expect(h).toContain('Not counted: Your passive tree');
    expect(h).not.toContain('//');
  });

  it('offers both ring slots and marks the best one', () => {
    const h = card({ item: RING });
    expect(h).toContain('Ring 1');
    expect(h).toContain('Ring 2');
    expect(h).toContain('(best)');
    expect(h).toContain('aria-pressed="true"');
  });

  it('shows nothing for other items and a plain message without a character, packs or worn items', () => {
    expect(card({ item: parseItem(text('Flasks', 'Iron Flask', ['+10 to Armour']), bases) })).toBe('');
    expect(card({ character: null })).toContain('Import your character');
    expect(card({ set: null })).toContain('Loading the rule packs');
    expect(card({ character: { ...character, gear: undefined } })).toContain('verdict-cannot');
  });

  it('keeps the build verdict and shows it on the Dashboard only for the same item', () => {
    const s = store();
    saveLastVs(BOOTS, { tone: 'worse', label: 'Worse for your build', headline: 'Your weakest spot gets weaker', text: '' }, s);
    const vs = loadLastVs(s);
    expect(vs).toMatchObject({ schema: 1, name: 'Dread Track', baseType: 'Runeforged Tasalian Greaves', tone: 'worse', label: 'Worse for your build', headline: 'Your weakest spot gets weaker' });
    s.setItem('poe2app.lastItemVs', '{"schema":1,"name":"x","baseType":"y","tone":"great"}');
    expect(loadLastVs(s)).toBeNull();
    const last: LastItem = { schema: 1, savedAt: new Date().toISOString(), name: 'Dread Track', baseType: 'Runeforged Tasalian Greaves', rarity: 'rare', itemLevel: 82, verdict: 'check', headline: 'Mixed rare.', price: '', key: vs!.key };
    const dash = (l: LastItem) => renderToStaticMarkup(createElement(LastItemBody, { last: l, onNavigate: () => undefined, vs }));
    expect(dash(last)).toContain('verdict-skip">Worse for your build</span> Your weakest spot gets weaker');
    expect(dash({ ...last, key: 'other' })).not.toContain('Worse for your build');
  });
});
