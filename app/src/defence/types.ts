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

export type ResType = Exclude<DmgType, 'physical'>;
export const RES_TYPES: readonly ResType[] = ['fire', 'cold', 'lightning', 'chaos'];

// recoup: % of the damage taken of that type that comes back as Life
export interface RecoverySpec { lifeRegen: number; wardRegen: number; recoup: Partial<Record<DmgType, number>> }

// A character's defences as plain numbers (design section 3.4). origin says where each number came from.
export interface DefenceProfile {
  life: number;
  energyShield: number;
  mana: number;
  ward: number;
  armour: number;
  evasion: number;
  deflectionRating: number;
  blockPct: number;
  evadePct?: number; // PoB's evade chance against its own default enemy, used when no enemy accuracy is given
  deflectPct?: number; // PoB's deflect chance, same idea
  evadeBy?: Partial<Record<HitSource, number>>; // H5: PoB's Melee, Projectile, Spell and SpellProjectile evade chance, when exported
  spellBlockPct?: number; // H5: PoB's EffectiveSpellBlockChance, used for spell hits in place of blockPct
  resist: Record<ResType, { total: number; max: number; maxAssumed: boolean }>; // total = before the cap (PoB value + over-cap)
  pdr: number; // extra physical damage reduction %, on top of Armour
  armourAppliesTo: Partial<Record<ResType, number>>; // % of Armour that also counts against this type
  shift: Array<{ from: DmgType; to: DmgType; pct: number }>; // damage taken as
  recovery?: RecoverySpec; // D6a (absent: nothing recovers)
  damageTakenInc: number; // sum of increased (+) and reduced (-) damage taken %
  damageTakenMore: number[]; // each more (+) or less (-) damage taken %
  provenance: 'pob' | 'manual';
  origin: Record<string, string>;
  assumptions: string[];
}

// H5: the kind of hit, for Path of Building's evade chance by hit type and spell block.
export type HitSource = 'melee' | 'projectile' | 'spell' | 'spellProjectile';

// One hit or one second of damage over time hitting the character.
export interface DamageEvent {
  kind: 'hit' | 'dot';
  damage: Partial<Record<DmgType, number>>;
  enemy?: { overwhelm?: number; pen?: Partial<Record<ResType, number>>; exposed?: ResType[]; accuracy?: number };
  evadable?: boolean; // false for boss red-flash skills; missing = true for hits
  blockable?: boolean; // missing = true for hits
  source?: HitSource; // H5: melee, projectile, spell or spell projectile hit; missing = the general evade and block numbers
  state?: { shocked?: boolean; witheredStacks?: number };
  takenInc?: number;
  takenMore?: number[];
}

export interface TraceStep {
  stage: number;
  layer: string;
  type?: DmgType;
  before: number;
  after: number;
  applies: boolean;
  ruleIds: string[];
  whyNot?: string;
  note?: string;
}

export interface HitResult {
  packId: string;
  patch: string;
  kind: 'hit' | 'dot';
  raw: Record<DmgType, number>;
  shifted: Record<DmgType, number>;
  taken: Record<DmgType, number>;
  total: number;
  confidence: Confidence;
  ruleIds: string[];
  assumptions: string[];
  trace: TraceStep[];
}
