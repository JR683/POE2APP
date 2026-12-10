// Mechanics packs: check a pack file, find the rule that applies to a patch, and roll up confidence.
// No game numbers live here; they are all in the pack files (data/mechanics).
import { CONFIDENCES } from './types';
import type { Confidence, MechanicsPack, Rule } from './types';

const VER = /^\d+\.\d+\.\d+$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$/;

export function comparePatch(a: string, b: string): number {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

export const appliesTo = (r: Rule, patch: string): boolean =>
  comparePatch(r.patchFrom, patch) <= 0 && (r.patchTo == null || comparePatch(patch, r.patchTo) < 0);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isParam = (v: unknown): boolean => typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v));
const isParams = (v: unknown): boolean => isObj(v) && Object.values(v).every(isParam);

// Returns every problem found; an empty list means the pack can be used.
export function checkPack(data: unknown): string[] {
  const errors: string[] = [];
  const bad = (msg: string) => errors.push(msg);
  if (!isObj(data)) return ['the pack is not an object'];
  const p = data;
  if (p.schema !== 1) bad('schema must be 1');
  if (typeof p.id !== 'string' || !/^poe2-[\w.-]+$/.test(p.id)) bad('id must look like poe2-<name>');
  if (p.game !== 'poe2') bad('game must be poe2');
  if (typeof p.patch !== 'string' || !VER.test(p.patch)) bad('patch must look like 1.0.0');
  for (const k of ['builtAt', 'verifiedAt']) if (typeof p[k] !== 'string' || !DAY.test(p[k] as string)) bad(`${k} must be a date like 2026-12-09`);
  const refs = isObj(p.refs) ? p.refs : {};
  if (!isObj(p.refs)) bad('refs must be an object');
  for (const [k, r] of Object.entries(refs)) {
    if (!isObj(r) || typeof r.title !== 'string' || typeof r.url !== 'string' || !/^https:\/\//.test(r.url) || typeof r.accessed !== 'string' || !DAY.test(r.accessed)) bad(`ref ${k} needs a title, an https url and an accessed date`);
  }
  if (!Array.isArray(p.rules) || p.rules.length === 0) return [...errors, 'rules must be a non-empty list'];
  const patch = typeof p.patch === 'string' && VER.test(p.patch) ? p.patch : null;
  const seen: Rule[] = [];
  p.rules.forEach((raw: unknown, i: number) => {
    if (!isObj(raw)) return bad(`rule ${i} is not an object`);
    const r = raw as unknown as Rule;
    const at = `rule ${typeof r.id === 'string' ? r.id : i}`;
    if (typeof r.id !== 'string' || !ID.test(r.id)) bad(`${at}: id must be lower case words joined by dots`);
    if (typeof r.patchFrom !== 'string' || !VER.test(r.patchFrom)) return bad(`${at}: patchFrom must look like 0.3.0`);
    if (r.patchTo != null && (typeof r.patchTo !== 'string' || !VER.test(r.patchTo) || comparePatch(r.patchTo, r.patchFrom) <= 0)) return bad(`${at}: patchTo must be null or a later patch`);
    if (patch && comparePatch(r.patchFrom, patch) > 0) bad(`${at}: starts after the pack's patch`);
    if (r.stage != null && !(Number.isInteger(r.stage) && r.stage >= 1 && r.stage <= 10)) bad(`${at}: stage must be null or 1 to 10`);
    if (typeof r.formula !== 'string' || !r.formula) bad(`${at}: formula is missing`);
    if (!isParams(r.params)) bad(`${at}: params must be numbers, text or true/false`);
    if (!CONFIDENCES.includes(r.confidence)) bad(`${at}: confidence must be confirmed, community-tested or unverified`);
    if (!Array.isArray(r.sources) || r.sources.length === 0) bad(`${at}: needs at least one source`);
    else for (const s of r.sources) if (!isObj(s) || typeof s.claim !== 'string' || !s.claim || typeof s.ref !== 'string' || !(s.ref in refs)) bad(`${at}: source ${isObj(s) ? String(s.ref) : '?'} is not in refs or has no claim`);
    if (r.vectors !== undefined && !(Array.isArray(r.vectors) && r.vectors.every((v) => isObj(v) && typeof v.name === 'string' && isParams(v.in) && Number.isFinite(v.out) && typeof v.source === 'string'))) bad(`${at}: vectors need a name, inputs, a number out and a source`);
    if (r.alternatives !== undefined && !(Array.isArray(r.alternatives) && r.alternatives.every((a) => isObj(a) && typeof a.formula === 'string' && isParams(a.params) && typeof a.why === 'string'))) bad(`${at}: alternatives need a formula, params and why`);
    if (r.pob !== undefined && !(isObj(r.pob) && isParam(r.pob.value) && typeof r.pob.at === 'string')) bad(`${at}: pob needs a value and where it is`);
    const before = (a: Rule, b: Rule) => b.patchTo == null || comparePatch(a.patchFrom, b.patchTo) < 0;
    if (seen.some((o) => o.id === r.id && before(r, o) && before(o, r))) bad(`${at}: two rules with this id cover the same patch`);
    seen.push(r);
  });
  return errors;
}

export function loadPack(data: unknown): MechanicsPack {
  const errors = checkPack(data);
  if (errors.length) throw new Error(`Mechanics pack is not valid: ${errors.slice(0, 5).join('; ')}`);
  return data as MechanicsPack;
}

// The rule with this id for the given patch (the pack's own patch by default), or undefined when the pack has none.
export function findRule(pack: MechanicsPack, id: string, patch: string = pack.patch): Rule | undefined {
  return pack.rules.find((r) => r.id === id && appliesTo(r, patch));
}

export function rule(pack: MechanicsPack, id: string, patch: string = pack.patch): Rule {
  const r = findRule(pack, id, patch);
  if (!r) throw new Error(`The ${pack.id} pack has no rule ${id} for patch ${patch}.`);
  return r;
}

// A result is only as sure as the least sure rule it used. Nothing used means nothing vouches for it.
export function rollup(levels: Confidence[]): Confidence {
  if (levels.length === 0) return 'unverified';
  return CONFIDENCES[Math.max(...levels.map((c) => CONFIDENCES.indexOf(c)))];
}

export function confidenceOf(pack: MechanicsPack, ids: string[]): Confidence {
  return rollup(ids.map((id) => rule(pack, id).confidence));
}
