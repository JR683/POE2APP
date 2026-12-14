// Evade, Deflect and Block (design 3.3 stages 2, 6 and 8). They are separate rolls, so the expected damage is
// worst case x (1 - evade) x (1 - deflect x 40%) x (1 - block). The worst case assumes every roll fails.
import { rollup, rule } from './pack';
import { outcome } from './pools';
import type { Outcome } from './pools';
import type { Confidence, DamageEvent, DefenceProfile, HitSource, MechanicsPack } from './types';

// H5: the hit types Path of Building gives its own evade chance for, in the order the Defence tab shows them.
export const HIT_SOURCES: { source: HitSource; label: string }[] = [
  { source: 'melee', label: 'Melee' },
  { source: 'projectile', label: 'Projectile' },
  { source: 'spell', label: 'Spell' },
  { source: 'spellProjectile', label: 'Spell projectile' },
];

const n = (pack: MechanicsPack, id: string, key: string, patch: string): number => {
  const v = rule(pack, id, patch).params[key];
  if (typeof v !== 'number') throw new Error(`Pack parameter ${id} ${key} is missing.`);
  return v;
};

// Chance (%) that a monster with this accuracy misses the player (GGG 0.3.1 formula, numbers from the pack).
export function evadeChance(evasion: number, accuracy: number, pack: MechanicsPack, patch = pack.patch): number {
  const eva = n(pack, 'evade.formula', 'evaFactor', patch);
  const acc = n(pack, 'evade.formula', 'accFactor', patch);
  const minHit = n(pack, 'evade.formula', 'minHitPct', patch);
  if (evasion <= 0) return 0;
  const hit = Math.max(minHit / 100, Math.min(1, 1 - (eva * evasion) / (evasion + acc * Math.max(0, accuracy))));
  return (1 - hit) * 100;
}

// Chance (%) to Deflect a hit from a monster with this accuracy (GGG 0.5.0 formula, numbers from the pack).
export function deflectChance(deflection: number, accuracy: number, pack: MechanicsPack, patch = pack.patch): number {
  if (deflection <= 0) return 0;
  const scale = n(pack, 'deflect.chance', 'scale', patch);
  const f = n(pack, 'deflect.chance', 'defFactor', patch);
  const a = Math.max(0, accuracy);
  return Math.max(0, Math.min(n(pack, 'deflect.chance', 'maxPct', patch), scale * (1 - a / (a + f * deflection))));
}

export interface Avoidance { evadePct: number; deflectPct: number; blockPct: number; multiplier: number; notes: string[]; ruleIds: string[] }

export function avoidance(profile: DefenceProfile, ev: DamageEvent, pack: MechanicsPack, patch = pack.patch): Avoidance {
  const ids: string[] = [];
  const notes: string[] = [];
  if (ev.kind !== 'hit') return { evadePct: 0, deflectPct: 0, blockPct: 0, multiplier: 1, notes: ['Damage over time cannot be evaded, deflected or blocked'], ruleIds: [] };
  const acc = ev.enemy?.accuracy;
  let evadePct = 0;
  if (ev.evadable === false) notes.push('This hit cannot be evaded');
  else if (acc !== undefined) {
    evadePct = evadeChance(profile.evasion, acc, pack, patch);
    ids.push('evade.formula');
  } else if (ev.source && profile.evadeBy?.[ev.source] !== undefined) {
    evadePct = profile.evadeBy[ev.source] ?? 0; // H5: Path of Building's number for this hit type
    notes.push(`Evade ${evadePct}% against ${(HIT_SOURCES.find((h) => h.source === ev.source)?.label ?? '').toLowerCase()} hits is Path of Building's number`);
  } else if (profile.evadePct) {
    evadePct = profile.evadePct;
    notes.push(`Evade ${evadePct}% is Path of Building's number against its own default enemy`);
  }
  let deflectPct = 0;
  if (acc !== undefined && profile.deflectionRating > 0) {
    deflectPct = deflectChance(profile.deflectionRating, acc, pack, patch);
    ids.push('deflect.chance');
  } else if (profile.deflectPct) {
    deflectPct = profile.deflectPct;
    notes.push(`Deflect ${deflectPct}% is Path of Building's number against its own default enemy`);
  }
  const less = deflectPct > 0 ? n(pack, 'deflect.amount', 'lessPct', patch) : 0;
  if (deflectPct > 0) ids.push('deflect.amount');
  const spell = ev.source === 'spell' || ev.source === 'spellProjectile';
  const bp = spell && profile.spellBlockPct !== undefined ? profile.spellBlockPct : profile.blockPct; // H5: spell hits use spell block
  let blockPct = 0;
  if (ev.blockable === false) notes.push('This hit cannot be blocked');
  else if (bp > 0) {
    blockPct = Math.min(bp, n(pack, 'block.cap', 'hardMaxPct', patch));
    ids.push('block.cap', 'block.prevents_all');
  }
  const multiplier = (1 - evadePct / 100) * (1 - (deflectPct / 100) * (less / 100)) * (1 - blockPct / 100);
  return { evadePct, deflectPct, blockPct, multiplier, notes, ruleIds: ids };
}

export interface HitReport { worst: Outcome; expectedTotal: number; avoid: Avoidance; confidence: Confidence; ruleIds: string[] }

// Worst case (every roll fails, pools and survival) next to the expected damage over many such hits.
export function hitReport(profile: DefenceProfile, ev: DamageEvent, pack: MechanicsPack, patch = pack.patch): HitReport {
  const worst = outcome(profile, ev, pack, {}, patch);
  const avoid = avoidance(profile, ev, pack, patch);
  const ruleIds = [...new Set([...worst.ruleIds, ...avoid.ruleIds])].sort();
  return { worst, avoid, expectedTotal: worst.hit.total * avoid.multiplier, ruleIds, confidence: rollup(ruleIds.map((id) => rule(pack, id, patch).confidence)) };
}
