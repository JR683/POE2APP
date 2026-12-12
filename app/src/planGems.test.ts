// G3: Your setup from the Build Planner plan, and Save to Build Planner (mockup GEMS-G-C), into the plan and the .build file.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { makeBuildFile } from './buildFileLib';
import type { Plan } from './buildFileLib';
import GemCompare from './GemCompareCard';
import type { GemData, SupportEntry } from './gemDataLib';
import { supportsFor } from './offence/gemLibrary';
import type { GemSet } from './offence/gemLoader';
import { CASCADE, NOVA, SET } from './offence/sources.fixture';
import { PlanLink, setupFromPlan, withSkillSetup } from './planGems';

const M = 'Metadata/Items/Gems/';
const sup = (name: string, requires: string[], stats: { stat: string; values: number }[]): SupportEntry => ({ effect: 'Support' + name.replace(/\W/g, '') + 'Player', name, family: name, requires, excludes: [], adds: [], flags: [], stats });
const CD = sup('Controlled Destruction I', ['Spell'], [{ stat: 'support_controlled_destruction_spell_damage_+%_final', values: 25 }]);
const row = (name: string, effect: string, support: boolean) => ({ id: M + (support ? 'SupportGem' : 'SkillGem') + name.replace(/\W/g, ''), name, effect, support, gemType: '', tags: [], tier: 1, req: [0, 0, 100] as [number, number, number], maxLevel: 20, weapons: [] });
const supports = [CASCADE, CD];
const gems: GemData = { ...SET.gems!, supports, gems: [row('Ice Nova', NOVA.effect, false), ...supports.map((s) => row(s.name, s.effect, true))] };
const G: GemSet = { ...SET, gems, skills: { ...SET.skills!, skills: [NOVA] } };
const PLAN: Plan = {
  schema: 1, name: 'Frost', description: '', ascendancy: '', patch: null, missing: 0, passives: [], left: [],
  skills: [{ id: M + 'SkillGemIceNova', name: 'Ice Nova', level: 18, note: 'Main nova.', supports: [{ id: M + 'SupportGemSpellCascade', name: 'Spell Cascade', note: 'Keep.' }] }],
};
const card = (plan: Plan | null, saved: Plan[] = []): string => renderToStaticMarkup(createElement(PlanLink.Provider, { value: { load: () => plan, save: (p: Plan) => saved.push(p) > 0 } }, createElement(GemCompare, { gems: G, skill: 'Ice Nova', fits: supportsFor(G, 'Ice Nova') })));

describe('G3 Skill & Supports and the plan', () => {
  it('reads your setup from the plan', () => {
    expect(setupFromPlan(PLAN, 'Ice Nova')).toEqual({ level: 18, supports: ['Spell Cascade'] });
    expect(setupFromPlan(PLAN, 'Spark')).toBeNull();
    expect(setupFromPlan(null, 'Ice Nova')).toBeNull();
  });
  it('saves a setup into the plan and the .build file, keeping notes', () => {
    const r = withSkillSetup(PLAN, G, 'Ice Nova', 20, ['Spell Cascade', 'Controlled Destruction I', 'Nope']);
    expect(r.ok).toBe(true);
    expect(r.plan?.skills).toEqual([{ id: M + 'SkillGemIceNova', name: 'Ice Nova', level: 20, note: 'Main nova.', supports: [{ id: M + 'SupportGemSpellCascade', name: 'Spell Cascade', note: 'Keep.' }, { id: M + 'SupportGemControlledDestructionI', name: 'Controlled Destruction I', note: '' }] }]);
    expect(r.message).toBe('Saved Ice Nova (level 20) with Spell Cascade, Controlled Destruction I to your plan. Export .build to take it to the game. Not in the gem data, so left out: Nope.');
    expect(makeBuildFile(r.plan!).skills).toEqual([{ id: M + 'SkillGemIceNova', additional_text: 'Main nova.', support_skills: [{ id: M + 'SupportGemSpellCascade', additional_text: 'Keep.' }, M + 'SupportGemControlledDestructionI'] }]);
    expect(PLAN.skills[0].supports).toHaveLength(1);
  });
  it('adds a skill the plan does not have, and needs a plan', () => {
    const r = withSkillSetup({ ...PLAN, skills: [] }, G, 'Ice Nova', 1, []);
    expect(r.plan?.skills.map((s) => [s.id, s.level, s.supports.length])).toEqual([[M + 'SkillGemIceNova', 1, 0]]);
    expect(r.message).toContain('Added Ice Nova (level 1) with no supports');
    expect(withSkillSetup(null, G, 'Ice Nova', 1, []).ok).toBe(false);
    expect(withSkillSetup(PLAN, G, 'Spark', 1, []).message).toContain('not in the gem data');
  });
  it('starts Your setup from the plan, with Save to Build Planner', () => {
    const h = card(PLAN);
    expect(h).toContain('your setup (Spell Cascade)');
    expect(h).toContain('value="18"');
    expect(h).toContain('Your setup is from your plan: level 18, 1 support.');
    expect(h).toContain('>Save to Build Planner</button>');
    expect(h).not.toContain('Nothing is saved yet');
  });
  it('says when the skill is not in the plan, or there is no plan', () => {
    expect(card({ ...PLAN, skills: [] })).toContain('Ice Nova is not in your plan yet: Save to Build Planner adds it.');
    expect(card(null)).toContain('Make a plan in the Build Planner first');
    expect(renderToStaticMarkup(createElement(GemCompare, { gems: G, skill: 'Ice Nova', fits: [] }))).not.toContain('Save to Build Planner');
  });
});
