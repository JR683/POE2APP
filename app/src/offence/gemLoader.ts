// O6c: loads the gem data for the app from our own site, the way game/skills.json is loaded: a fresh copy each time with no-store
// (the service worker leaves /game/ and /gems/ alone), so a rule fix or the 1.0 data swap needs no release. Never throws.
import { parseGemData } from '../gemDataLib';
import type { GemData, GemSkillData } from '../gemDataLib';
import { checkGemRules, parseVerified, rulesFor } from '../gemRulesLib';
import type { GemRule, GemRules, VerifiedEntry } from '../gemRulesLib';
import { parseDmgRules } from './enemy';
import type { DmgSet } from './enemy';

export const GEM_FILES = { gems: 'game/gems.json', skills: 'game/gem-skills.json', rules: 'gems/gem-rules.json', verified: 'gems/verified.json', dmg: 'gems/dmg-rules.json' } as const;
export type GemFetch = (url: string, init?: { cache?: 'no-store' }) => Promise<{ ok: boolean; status?: number; text: () => Promise<string> }>;
export interface GemSet { gems: GemData | null; skills: GemSkillData | null; rules: GemRule[]; verified: VerifiedEntry[]; errors: string[]; dmg?: DmgSet | null } // DX2: the enemy presets for the data patch

// A saved gem-skills.json, or null when it is not one. Skills with a broken shape are dropped.
export function parseGemSkills(text: string): GemSkillData | null {
  try {
    const j = JSON.parse(text) as Partial<GemSkillData> | null;
    if (!j || j.schema !== 1 || typeof j.fetchedAt !== 'string' || typeof j.fingerprint !== 'string' || !Array.isArray(j.skills)) return null;
    const skills = j.skills.filter((s) => !!s && typeof s.effect === 'string' && typeof s.name === 'string' && Array.isArray(s.types) && Array.isArray(s.sets) && s.sets.every((x) => !!x && Array.isArray(x.stats) && Array.isArray(x.flags)));
    return { ...(j as GemSkillData), skills };
  } catch {
    return null;
  }
}

export async function loadGemSet(fetchFn: GemFetch = (u, i) => fetch(u, i), now: () => number = Date.now): Promise<GemSet> {
  const errors: string[] = [];
  const get = async (name: keyof typeof GEM_FILES): Promise<string> => {
    try {
      const r = await fetchFn(`${GEM_FILES[name]}?ts=${now()}`, { cache: 'no-store' });
      if (r.ok) return await r.text();
      errors.push(`${GEM_FILES[name]} could not be loaded (status ${r.status ?? 'unknown'})`);
    } catch {
      errors.push(`${GEM_FILES[name]} could not be loaded`);
    }
    return '';
  };
  const [g, s, r, v] = [await get('gems'), await get('skills'), await get('rules'), await get('verified')];
  const gems = g ? parseGemData(g) : null;
  const skills = s ? parseGemSkills(s) : null;
  if (g && !gems) errors.push('game/gems.json is not in the expected form');
  if (s && !skills) errors.push('game/gem-skills.json is not in the expected form');
  let rules: GemRule[] = [];
  let verified: VerifiedEntry[] = [];
  try {
    const raw: unknown = r ? JSON.parse(r) : null;
    const bad = r ? checkGemRules(raw) : [];
    if (bad.length) errors.push('gems/gem-rules.json was not used: ' + bad[0]);
    else if (r) rules = rulesFor(raw as GemRules, gems ? gems.dataPatch : null);
  } catch {
    errors.push('gems/gem-rules.json is not valid JSON');
  }
  try {
    verified = (v ? parseVerified(JSON.parse(v)) : []) ?? [];
  } catch {
    errors.push('gems/verified.json is not valid JSON');
  }
  const d = await get('dmg');
  const dmg = d ? parseDmgRules(d, gems ? gems.dataPatch : null) : null;
  if (dmg?.error) errors.push(dmg.error);
  return { gems, skills, rules, verified, dmg: dmg?.set ?? null, errors };
}
