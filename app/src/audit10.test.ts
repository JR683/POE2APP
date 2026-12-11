// AUDIT10: three small 1.0 audit items. COMPAT10: the 1.0 caster weapon prefixes and suffixes in the line table.
// RULES10: the four stat ids no 1.0 support uses any more stay for 0.5 gem data only. STAMP10: no "Press the button" on the live site, and the data notice names the item data stamp.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import modRaw from '../../data/gems/mod-lines.json?raw';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import syncRaw from './PriceSync.tsx?raw';
import { NoticeBody } from './GameDataNotice';
import { parseGameIndex } from './gameDataLib';
import { checkGemRules, classifyStat, rulesFor, vanishedStats } from './gemRulesLib';
import type { GemRules } from './gemRulesLib';
import { classifyLine, parseModTable } from './modLinesLib';
import type { ModTable } from './modLinesLib';
import { heraldBurn } from './offence/ailment';
import type { ActiveEntry } from './gemDataLib';

const TABLE = parseModTable(JSON.parse(modRaw)) as ModTable;
const RULES = JSON.parse(rulesRaw) as GemRules;
const line = (s: string) => classifyLine(s, TABLE);
const st = (s: string) => classifyLine(s, TABLE).status;
const OLD = ['herald_of_ash_burning_%_overkill_damage_per_minute', 'support_chain_hit_damage_+%_final', 'support_chaos_support_non_chaos_damage_+%_final', 'support_withering_touch_damage_+%_final'];
// 1.0 support stats as published on 11 Dec (still stamped 0.5.5.10): none of the four old stat ids.
const NOW = ['number_of_chains', 'support_chain_hit_damage_+%_final_after_chaining', 'support_withered_base_duration_ms', 'support_deadly_poison_hit_damage_+%_final', 'support_spell_cascade_damage_+%_final', 'base_fire_damage_to_deal_per_minute'];
const LIVE = { dataPatch: '0.5.5.10', gems: [], prints: {}, supports: [{ effect: 'ChainPlayer', name: 'Chain I', stats: NOW.map((stat) => ({ stat, values: 1 })), flags: [] }] };
const ASH05 = { effect: 'HeraldOfAshPlayer', name: 'Herald of Ash', types: [], levels: {}, sets: [{ label: 'Buff', flags: [], stats: [{ stat: 'herald_of_ash_burning_%_overkill_damage_per_minute', values: [1000] }, { stat: 'herald_of_ash_overkill_threshold_%', values: 20 }] }] } as unknown as ActiveEntry;

describe('COMPAT10: 1.0 caster weapon lines', () => {
  it('counts the 1.0 more Spell Damage prefixes, and more of one damage type', () => {
    expect(line('37% more Spell Damage')).toMatchObject({ status: 'counted', mod: { id: 'more-spell', kind: 'more', value: 37 } });
    expect(line('30% more Fire Damage')).toMatchObject({ status: 'counted', mod: { kind: 'more', value: 30, types: ['fire'] } });
    expect(line('20% more Elemental Damage')).toMatchObject({ status: 'counted', mod: { kind: 'more', types: ['fire', 'cold', 'lightning'] } });
    expect(['Physical', 'Cold', 'Lightning', 'Chaos'].map((t) => st('12% more ' + t + ' Damage'))).toEqual(['counted', 'counted', 'counted', 'counted']);
  });
  it('knows the new suffixes on wands, staves and sceptres', () => {
    const got = ['15% increased Effect of Curses', '35% increased amount of Decay Inflicted', '12% chance for Spell Skills to fire 2 additional Projectiles', '+1 to maximum number of Elemental Infusions', '30% increased Exposure Effect', '25% increased Withered Magnitude', '40% chance when you gain a Power Charge to gain an additional Power Charge', '30% Surpassing Chance to gain a Puppet Master stack whenever you use a Command Skill'].map(line);
    expect(got.map((r) => r.status)).toEqual(Array(8).fill('later'));
    expect(got.slice(0, 2).map((r) => r.why)).toEqual(['curse effect', 'Decay']);
  });
});

describe('RULES10: the four old stat ids', () => {
  it('keeps them for 0.5 gem data only', () => {
    expect(checkGemRules(RULES)).toEqual([]);
    for (const s of OLD) {
      expect(classifyStat(rulesFor(RULES, '0.5.5.10'), s)).not.toBeNull();
      expect(classifyStat(rulesFor(RULES, '1.0.0'), s)).toBeNull();
    }
    expect(classifyStat(rulesFor(RULES, '0.5.5.10'), 'herald_of_ash_burning_%_overkill_damage_per_minute')?.effect).toBe('dotBase');
  });
  it('does not call them vanished while the 1.0 gem data is stamped 0.5.5.10', () => {
    expect(vanishedStats(LIVE, rulesFor(RULES, LIVE.dataPatch), ['herald_of_ash_%_overkill_damage_as_fire_attack_damage']).filter((s) => OLD.includes(s))).toEqual([]);
  });
  it('still works out the 0.5 Herald of Ash burn', () => {
    expect(heraldBurn(ASH05, 1, rulesFor(RULES, '0.5.5.10'))?.pctPerSec).toBeCloseTo(1000 / 60);
  });
});

describe('STAMP10: stale text', () => {
  it('does not tell the live site to press a button it does not have', () => {
    expect(syncRaw).toContain("sub = onLiveSite ? 'The live site gets prices once an hour. Reload the page for newer ones.' : 'Press the button to get prices from GitHub.';");
  });
  it('says the data notice patch is the item data source stamp', () => {
    const gi = parseGameIndex(JSON.stringify({ schema: 1, source: 'RePoE', fetchedAt: '2026-12-11T22:20:37.953Z', dataPatch: '0.5.5.10', currentPatch: '1.0.0.2', counts: { bases: 1836 } }));
    const html = renderToStaticMarkup(createElement(NoticeBody, { index: gi }));
    expect(html).toContain('Item bases: patch 0.5.5.10 (the stamp of the item data source; the gem data comes from Path of Building and can be newer)');
  });
});
