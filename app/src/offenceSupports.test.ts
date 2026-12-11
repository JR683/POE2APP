import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import css from './styles.css?raw';
import cardSrc from './offence/SupportsCard.tsx?raw';
import { loadPack } from './defence/pack';
import type { PackSet } from './defence/packLoader';
import type { ActiveEntry, GemData, SupportEntry } from './gemDataLib';
import { rulesFor } from './gemRulesLib';
import type { GemRules } from './gemRulesLib';
import { OffenceBody } from './OffenceView';
import type { GemSet } from './offence/gemLoader';
import type { Offence } from './offence/skills';
import SupportsCard from './offence/SupportsCard';
import { NOT_WORKED_OUT_LIST } from './offence/view';

const one = loadPack(JSON.parse(raw10));
const packs: PackSet = { packs: [{ id: one.id, file: `${one.id}.json`, label: '1.0 (current)', isDefault: true, patch: one.patch, pack: one }], errors: [] };
const NOVA: ActiveEntry = { effect: 'IceNovaPlayer', name: 'Ice Nova', types: ['Spell', 'Damage', 'Area', 'Cold', 'Cascadable'], castTime: 1, levels: {},
  sets: [{ label: 'Ice Nova', flags: ['area'], stats: [{ stat: 'spell_minimum_base_cold_damage', values: 131 }, { stat: 'spell_maximum_base_cold_damage', values: 196 }] }] };
const CASCADE: SupportEntry = { effect: 'SupportSpellCascadePlayer', name: 'Spell Cascade', family: 'SpellCascade', requires: ['Cascadable'], excludes: [], adds: [], flags: [],
  stats: [{ stat: 'support_spell_cascade_number_of_cascades_per_side', values: 1 }, { stat: 'support_spell_cascade_damage_+%_final', values: -30 }] };
const STAMP = { schema: 1 as const, source: 's', commit: null, gemsCommit: null, dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f' };
const row = (name: string, effect: string, support: boolean) => ({ id: 'G/' + effect, name, effect, support, gemType: '', tags: [], tier: 1, req: [0, 0, 0] as [number, number, number], maxLevel: 20, weapons: [] });
const GEMS: GemData = { ...STAMP, counts: { gems: 2, supports: 1, skills: 1 }, prints: {}, supports: [CASCADE], gems: [row('Ice Nova', NOVA.effect, false), row('Spell Cascade', CASCADE.effect, true)] };
const SET: GemSet = { gems: GEMS, skills: { ...STAMP, skills: [NOVA] }, rules: rulesFor(JSON.parse(rulesRaw) as GemRules, '0.5.5.10'), verified: [], errors: [] };
const O: Offence = { main: 1, weaponSet: 1, weapon: null, offhand: null, stats: {},
  groups: [{ name: 'Ice Nova', level: 20, supports: ['Spell Cascade'], supportIds: ['G/SupportSpellCascadePlayer'], supportLevels: [1], enabled: true, set1: true, set2: true, slot: null, source: null }] };
const tab = (gems?: GemSet | null) => renderToStaticMarkup(createElement(OffenceBody, { character: { offence: O }, set: packs, game: { bases: [], index: null, skills: null, gems } }));

describe('supports card on the Offence tab (O6d, mockup O6-A)', () => {
  it('shows the ledger, the scenario switch with a pack of 3, the tiles and the maths', () => {
    const h = tab(SET);
    for (const t of ['Ice Nova worked out here', 'Path of Building not asked', '? Unverified', 'One enemy', 'Pack of 3 per area', 'Assumes:', 'Enemies per area', 'All projectiles hit', 'What the app counted', 'Hit after it', 'Average hit on one enemy', 'Hits per use', '1 / 9', 'Damage a second', 'Not counted:', 'Show the maths']) expect(h).toContain(t);
    expect(h).toContain('<td class="n">114.5</td>');
    expect(h).toContain('one enemy · pack 1,030');
    expect(h.indexOf('Ice Nova worked out here')).toBeLessThan(h.indexOf('Not worked out yet'));
  });
  it('stays away without gem data or for an attack, and the pack view swaps the big number', () => {
    expect(tab(null)).not.toContain('Ice Nova worked out here');
    expect(tab()).not.toContain('Ice Nova worked out here');
    const p = renderToStaticMarkup(createElement(SupportsCard, { offence: O, set: SET, initialScenario: 'pack' }));
    expect(p).toContain('<div class="big">1,030</div>');
    expect(p).toContain('pack of 3 · one enemy 114.5');
  });
  it('has its styles, plain JSX and an up to date not worked out list', () => {
    for (const c of ['.def .sup-t', '.def .sup-seg button.on', '.def .sup-assume', '.def .fx.less', '.def .fx.nc', '.def .sup-phase']) expect(css).toContain(c);
    expect(cardSrc.split('\n').filter((l) => l.includes('//') && !l.trimStart().startsWith('//'))).toEqual([]);
    expect(NOT_WORKED_OUT_LIST.join(' ')).toContain('passive tree and gear for weapon attacks');
    expect(NOT_WORKED_OUT_LIST.join(' ')).not.toContain('spells and minions are not covered yet');
  });
});
