// G3: the Skill & Supports compare and the Build Planner plan (approved mockup GEMS-G-C, Your setup and Save to Build Planner).
// Your setup starts from the skill in your plan; saving puts the skill, its level and its supports in the plan, so the .build file has them.
// Gem ids are the game's own (Metadata/Items/Gems/...), from the saved gem data, as in plans made from Path of Building.
import { createContext } from 'react';
import type { Plan, PlanSkill } from './buildFileLib';
import type { GemSet } from './offence/gemLoader';

export interface PlanLinkValue { load: () => Plan | null; save: (plan: Plan) => boolean }
// Given by the Build Planner page. Without it (a test, another page) there is no plan to read or save.
export const PlanLink = createContext<PlanLinkValue | null>(null);

export interface PlanSetup { level: number; supports: string[] }
export interface SaveResult { plan: Plan | null; message: string; ok: boolean }

const findSkill = (plan: Plan, skill: string, id = ''): PlanSkill | undefined => plan.skills.find((s) => (id && s.id === id) || s.name === skill);

// The skill's level and supports in the plan, or null when the plan does not have it.
export function setupFromPlan(plan: Plan | null, skill: string): PlanSetup | null {
  const s = plan ? findSkill(plan, skill) : undefined;
  return s ? { level: s.level, supports: s.supports.map((x) => x.name).filter(Boolean) } : null;
}

// Puts one skill setup in the plan: the same skill keeps its note and the notes of supports it keeps; a new skill goes at the end.
export function withSkillSetup(plan: Plan | null, set: GemSet, skill: string, level: number, supports: string[]): SaveResult {
  if (!plan) return { plan: null, ok: false, message: 'Make a plan first (Make a plan from my character, or Import .build), then save this setup to it.' };
  const rows = set.gems?.gems ?? [];
  const gem = rows.find((g) => !g.support && g.name === skill);
  if (!gem) return { plan, ok: false, message: `${skill} is not in the gem data, so it cannot go in the .build file.` };
  const old = findSkill(plan, skill, gem.id);
  const missing: string[] = [];
  const sups = supports.flatMap((name) => {
    const kept = old?.supports.find((x) => x.name === name);
    if (kept) return [kept];
    const row = rows.find((g) => g.support && g.name === name);
    if (!row) missing.push(name);
    return row ? [{ id: row.id, name, note: '' }] : [];
  });
  const next: PlanSkill = { id: old?.id || gem.id, name: skill, level, note: old?.note ?? '', supports: sups };
  const skills = old ? plan.skills.map((s) => (s === old ? next : s)) : [...plan.skills, next];
  const words = `${skill} (level ${level}) with ${sups.length ? sups.map((x) => x.name).join(', ') : 'no supports'}`;
  const lost = missing.length ? ` Not in the gem data, so left out: ${missing.join(', ')}.` : '';
  return { plan: { ...plan, skills }, ok: true, message: `${old ? 'Saved' : 'Added'} ${words} to your plan. Export .build to take it to the game.${lost}` };
}
