// GEMS10: the eight stats that Check gems listed first as not counted yet are named in the rules: two ignored, six known but not worked out yet.
import { describe, expect, it } from 'vitest';
import rulesRaw from '../../data/gems/gem-rules.json?raw';
import { checkGemRules, classifyStat, coverage, rulesFor, vanishedStats } from './gemRulesLib';
import type { GemRules } from './gemRulesLib';

const REAL = JSON.parse(rulesRaw) as GemRules;
const IGNORED = ['floor', 'infernal_legion_minion_burning_effect_radius'];
const LATER = ['base_maximum_seals_for_skill', 'base_skill_is_sealed_skill', 'support_double_barrel_number_of_crossbow_bolts_+', 'base_cooldown_speed_+%_final', 'cannot_cause_bleeding', 'cannot_break_armour'];
const sup = (name: string, stats: string[], flags: string[] = []) => ({ effect: name + 'Player', name, stats: stats.map((stat) => ({ stat, values: 1 })), flags });
const GEMS = {
  dataPatch: '0.5.5.10',
  gems: [],
  prints: {},
  supports: [sup('Ambrosia', ['consume_x'], ['floor']), sup('Legion', ['infernal_legion_minion_burning_effect_radius']), sup('Unleash', ['base_maximum_seals_for_skill'], ['base_skill_is_sealed_skill']), sup('Bloodlust', ['dmg_x'], ['cannot_cause_bleeding'])],
};

describe('GEMS10 the eight stats in the rules', () => {
  it('keeps the rules file valid', () => {
    expect(checkGemRules(REAL)).toEqual([]);
  });
  it('ignores the two that do not touch the hit', () => {
    for (const patch of ['0.5.5.10', '1.0.0']) {
      const rules = rulesFor(REAL, patch);
      for (const s of IGNORED) expect(classifyStat(rules, s)?.effect, s).toBe('ignore');
    }
  });
  it('marks the six others as known but not worked out yet, with a reason', () => {
    for (const patch of ['0.5.5.10', '1.0.0']) {
      const rules = rulesFor(REAL, patch);
      for (const s of LATER) {
        const r = classifyStat(rules, s);
        expect(r?.effect, s).toBe('later');
        expect(r?.note, s).toContain('not worked out yet');
      }
    }
  });
  it('takes all eight off the list of stats not counted yet, and no rule counts any of them', () => {
    const rules = rulesFor(REAL, '0.5.5.10');
    const c = coverage(GEMS, rules);
    expect(c.unknown.map((u) => u.stat)).toEqual(['consume_x', 'dmg_x']);
    expect(rules.filter((r) => [...IGNORED, ...LATER].some((s) => r.stats.includes(s))).every((r) => r.effect === 'ignore' || r.effect === 'later')).toBe(true);
  });
  it('a support with only an ignored stat has no damage effect, and a sealed skill stays not counted', () => {
    const c = coverage({ ...GEMS, supports: [sup('Legion', ['infernal_legion_minion_burning_effect_radius']), sup('Unleash', ['base_maximum_seals_for_skill'], ['base_skill_is_sealed_skill'])] }, rulesFor(REAL, '0.5.5.10'));
    expect(c.noDamage).toEqual(['Legion']);
    expect(c.none).toEqual(['Unleash']);
  });
  it('does not call any of the eight vanished while gems use them', () => {
    const rules = rulesFor(REAL, '0.5.5.10');
    const all = [...IGNORED, ...LATER];
    const used = { ...GEMS, supports: [sup('All', all)] };
    expect(vanishedStats(used, rules).filter((s) => all.includes(s))).toEqual([]);
  });
});
