// Defence engine types (design: DEFENSE-SYSTEM.md section 3.4). Engine files import nothing from React or the browser.
export type Confidence = 'confirmed' | 'community-tested' | 'unverified';
export const CONFIDENCES: readonly Confidence[] = ['confirmed', 'community-tested', 'unverified'];

export type Param = number | string | boolean;

// Where a claim comes from: ref names an entry in the pack's refs list.
export interface Source { ref: string; claim: string }
export interface Ref { title: string; url: string; accessed: string }

// A test vector for a rule; the formula steps (D1, D2) check them.
export interface Vector { name: string; in: Record<string, Param>; out: number; tol?: number; source: string }

export interface Rule {
  id: string;
  patchFrom: string; // first patch the rule applies to, e.g. 0.3.0
  patchTo?: string | null; // first patch it no longer applies to; missing or null = still applies
  stage?: number | null; // step in the damage pipeline (1 to 10); missing or null = not a pipeline step
  formula: string; // name of the implementation; numbers live in params, never in code
  params: Record<string, Param>;
  confidence: Confidence;
  sources: Source[];
  note?: string;
  alternatives?: Array<{ formula: string; params: Record<string, Param>; why: string }>;
  vectors?: Vector[];
  pob?: { value: Param; at: string }; // the older value Path of Building 2 still uses, when the pack overrides it
}

export interface MechanicsPack {
  schema: 1;
  id: string;
  game: 'poe2';
  patch: string;
  builtAt: string;
  verifiedAt: string;
  refs: Record<string, Ref>;
  rules: Rule[];
}

export type DmgType = 'physical' | 'fire' | 'cold' | 'lightning' | 'chaos';
export const DAMAGE_TYPES: readonly DmgType[] = ['physical', 'fire', 'cold', 'lightning', 'chaos'];
