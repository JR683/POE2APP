// G2b: the One enemy and Pack columns (mockup GEMS-G-C) and the setup compare card (mockup GEMS-G-B) in the Skill & Supports card.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from './styles.css?raw';
import GemBrowser from './GemBrowser';
import GemCompare from './GemCompareCard';
import type { CompareStart } from './GemCompareCard';
import type { GemData, SupportEntry } from './gemDataLib';
import { supportsFor } from './offence/gemLibrary';
import type { GemSet } from './offence/gemLoader';
import { CASCADE, NOVA, SET } from './offence/sources.fixture';

const sup = (name: string, requires: string[], stats: { stat: string; values: number }[]): SupportEntry => ({ effect: 'Support' + name.replace(/\W/g, '') + 'Player', name, family: name, requires, excludes: [], adds: [], flags: [], stats });
const ECHO = sup('Spell Echo', ['Cascadable'], [{ stat: 'support_spell_echo_number_of_echo_cascades', values: 1 }, { stat: 'support_multicast_cast_speed_+%_final', values: -30 }]);
const CD = sup('Controlled Destruction I', ['Spell'], [{ stat: 'support_controlled_destruction_spell_damage_+%_final', values: 25 }]);
const FORK = sup('Fork', ['Projectile'], []);
const row = (name: string, effect: string, support: boolean) => ({ id: 'G/' + name, name, effect, support, gemType: '', tags: [], tier: 1, req: [0, 0, 100] as [number, number, number], maxLevel: 20, weapons: [] });
const supports = [CASCADE, ECHO, CD, FORK];
const gems: GemData = { ...SET.gems!, supports, gems: [row('Ice Nova', NOVA.effect, false), ...supports.map((s) => row(s.name, s.effect, true))] };
const G: GemSet = { ...SET, gems, skills: { ...SET.skills!, skills: [NOVA] } };
const card = (start: CompareStart = {}): string => renderToStaticMarkup(createElement(GemCompare, { gems: G, skill: 'Ice Nova', fits: supportsFor(G, 'Ice Nova'), start }));

describe('G2b compare in the Skill & Supports card', () => {
  it('gives every support that fits its change on one enemy and a pack', () => {
    const h = card();
    expect(h).toContain('<th class="n">One enemy</th><th class="n">Pack</th>');
    expect(h).toContain('3 fit, 1 do not');
    expect(h).toContain('Ice Nova alone');
    expect(h).toContain('<span class="gm-good">+25%</span>');
    expect(h).toContain('<span class="gm-bad">\u221230%</span></td><td class="n"><span class="gm-good">+110%</span>');
    expect(h).toContain('needs Projectile');
    expect(h).toContain('>Add</button>');
  });
  it('compares your setup with the others, with the change in words', () => {
    const h = card({ setups: [['Spell Cascade'], ['Spell Echo']] });
    expect(h).toContain('Compare setups');
    expect(h).toContain('Assumes: pack = 3 enemies in every area.');
    expect(h).toContain('<h3>Your setup</h3>');
    expect(h).toContain('Setup 2<button');
    expect(h).toContain('<td>Hits per use</td><td class="n">1 / 9</td>');
    expect(h).toContain('<td>Damage a second, pack</td><td class="n">1,030</td>');
    expect(h).toContain('On one enemy 228.9 against 114.5: +100%. On a pack 687 against 1,030: \u221233%.');
    expect(h).toContain('your setup (Spell Cascade)');
    expect(h).toContain('in setup');
    expect(h).toContain('<option value="Controlled Destruction I">');
    expect(h).toContain('>Add a setup</button>');
  });
  it('stops at three setups', () => {
    expect(card({ setups: [[], [], [], []] })).not.toContain('Add a setup');
    expect(card({ setups: [[], [], [], []] })).toContain('Setup 3');
  });
  it('opens from Supports that fit in the browser, and its styles are in the app', () => {
    const h = renderToStaticMarkup(createElement(GemBrowser, { gems: G, start: { pick: 'G/Ice Nova', fit: true } }));
    expect(h).toContain('One enemy');
    expect(h).toContain('Compare setups');
    for (const c of ['.gm-cols', '.gm-slot', '.gm-assume', '.gm-add']) expect(css).toContain(c);
  });
});
