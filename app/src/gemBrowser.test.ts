// G1b: the Skill & Supports browser card in the Build Planner (mockups GEMS-G-A and GEMS-G-C), drawn from the G1a data layer.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import css from './styles.css?raw';
import BuildPlanner from './BuildPlanner';
import GemBrowser from './GemBrowser';
import type { BrowserStart } from './GemBrowser';
import type { ActiveEntry, GemData, GemEntry, SupportEntry } from './gemDataLib';
import { rulesFor } from './gemRulesLib';
import type { GemRules } from './gemRulesLib';
import type { GemSet } from './offence/gemLoader';

const lv = (from: number, step: number): number[] => Array.from({ length: 20 }, (_, i) => from + step * i);
const st = (stat: string, values: number | number[]) => ({ stat, values });
const skill = (name: string, types: string[], stats: ReturnType<typeof st>[] = []): ActiveEntry => ({ effect: name.replace(/\W/g, '') + 'Player', name, types, castTime: 1, levels: {}, sets: [{ label: name, flags: [], stats }] });
const sup = (name: string, requires: string[], stats: ReturnType<typeof st>[] = []): SupportEntry => ({ effect: 'Support' + name.replace(/\W/g, '') + 'Player', name, family: name, requires, excludes: [], adds: [], stats, flags: [] });
const gem = (e: { effect: string; name: string }, support: boolean, tags: string[]): GemEntry => ({ id: 'G/' + e.name, name: e.name, effect: e.effect, support, gemType: '', tags, tier: 1, req: [0, 0, 100], maxLevel: support ? 1 : 20, weapons: [] });
const NOVA = skill('Ice Nova', ['Spell', 'Area', 'Cold', 'Cascadable'], [st('spell_minimum_base_cold_damage', lv(6, 2)), st('spell_maximum_base_cold_damage', lv(8, 3)), st('freeze_multiplier_+%', 50)]);
const SPARK = skill('Spark', ['Spell', 'Projectile', 'Lightning']);
const CASCADE = sup('Spell Cascade', ['Cascadable'], [st('support_spell_cascade_damage_+%_final', -30)]);
const FORK = sup('Fork', ['Projectile']);
const STAMP = { schema: 1 as const, source: 's', commit: null, gemsCommit: null, dataPatch: '0.5.5.10', fetchedAt: 't', fingerprint: 'f' };
const gems = [gem(NOVA, false, ['intelligence', 'spell', 'area', 'cold']), gem(SPARK, false, ['intelligence', 'spell', 'projectile', 'lightning']), gem(CASCADE, true, ['support', 'spell']), gem(FORK, true, ['support', 'projectile'])];
const DATA: GemData = { ...STAMP, counts: { gems: 4, supports: 2, skills: 2 }, prints: {}, supports: [CASCADE, FORK], gems };
const SET: GemSet = { gems: DATA, skills: { ...STAMP, skills: [NOVA, SPARK] }, rules: rulesFor(JSON.parse(rulesRaw) as GemRules, '0.5.5.10'), verified: [], errors: [] };
const page = (start: BrowserStart = {}, set: GemSet | null = SET): string => renderToStaticMarkup(createElement(GemBrowser, { gems: set, start }));

describe('G1b the browser card', () => {
  it('says so when the gem data is not here', () => {
    expect(page({}, null)).toContain('The gem data is not here yet');
  });
  it('lists the skills with the count line, the type chips and the tag chips', () => {
    const h = page();
    expect(h).toContain('Find a gem');
    expect(h).toContain('2 of 2 skills \u00b7 data 0.5.5.10');
    expect(h).toContain('<button type="button" class="chip on">Skills</button>');
    expect(h).toContain('>Ice Nova</b>');
    expect(h).toContain('>Spark</b>');
    expect(h).toContain('>Cold</button>');
    expect(h).toContain('Pick a gem in the list');
  });
  it('filters by tag and by search', () => {
    expect(page({ tags: ['Cold'] })).not.toContain('>Spark</b>');
    expect(page({ tags: ['Cold'] })).toContain('1 of 2 skills');
    expect(page({ query: 'spark' })).not.toContain('>Ice Nova</b>');
    expect(page({ kind: 'support' })).toContain('2 of 2 supports');
  });
  it('shows a skill with its level table and other numbers', () => {
    const h = page({ pick: 'G/Ice Nova' });
    expect(h).toContain('<h3>Ice Nova</h3>');
    expect(h).toContain('Intelligence gem');
    expect(h).toContain('Cold damage');
    expect(h).toContain('<td class="n">6-8</td>');
    expect(h).toContain('<td class="n">44-65</td>');
    expect(h).toContain('Other numbers from the data: Freeze multiplier.');
    expect(h).toContain('>Supports that fit</button>');
  });
  it('opens the supports that fit, with the reason for the others', () => {
    const h = page({ pick: 'G/Ice Nova', fit: true });
    expect(h).toContain('Supports that fit Ice Nova');
    expect(h).toContain('1 fit, 1 do not');
    expect(h).toContain('\u221230% more damage');
    expect(h).toContain('needs Projectile');
  });
  it('shows a support with what it does and what it needs', () => {
    const h = page({ kind: 'support', pick: 'G/Fork' });
    expect(h).toContain('<dt>Needs</dt><dd>Projectile</dd>');
    expect(h).toContain('not in the damage number yet');
  });
  it('is no longer in the Build Planner, and its styles are in the app', () => {
    expect(renderToStaticMarkup(createElement(BuildPlanner, { character: null }))).not.toContain('Find a gem');
    for (const c of ['.gm-3', '.gm-list', '.gm-t', '.gm-chips']) expect(css).toContain(c);
  });
});
