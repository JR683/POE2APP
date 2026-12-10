// D6a: recovery over time. Life and Ward regeneration come from the Path of Building stats; recharge and Recoup from the pack.
import { findRule } from './pack';
import { DAMAGE_TYPES } from './types';
import type { DefenceProfile, DmgType, MechanicsPack, RecoverySpec } from './types';

export interface Rates {
  lifeRegen: number; esPerSec: number; esPct: number; esDelaySec: number; resetOnLoss: boolean; wardRegen: number; ruleIds: string[];
}
export interface Regen { perSec: number; cut: number; windowSec: number; ruleIds: string[] }
export interface Recoup { life: number; overSec: number; perSec: number; ruleIds: string[] }

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
export const noRecovery = (): RecoverySpec => ({ lifeRegen: 0, wardRegen: 0, recoup: {} });
export const noRegen = (): Regen => ({ perSec: 0, cut: 0, windowSec: 0, ruleIds: [] });

// Zero or negative (net loss) counts as none.
export function recoveryFromPob(defence: Record<string, number>, origin: Record<string, string>): RecoverySpec {
  const pick = (stat: string, field: string): number => {
    const v = num(defence[stat]);
    if (v > 0) origin[field] = `Path of Building stat ${stat}`;
    return v;
  };
  return { lifeRegen: pick('LifeRegenRecovery', 'lifeRegen'), wardRegen: pick('WardRegenRecovery', 'wardRegen'), recoup: {} };
}

export function recoveryRates(profile: DefenceProfile, pack: MechanicsPack, patch: string = pack.patch): Rates {
  const ids: string[] = [];
  const rec = profile.recovery ?? noRecovery();
  const lifeRegen = findRule(pack, 'recovery.life_regen', patch) ? rec.lifeRegen : 0;
  if (lifeRegen > 0) ids.push('recovery.life_regen');
  const es = findRule(pack, 'es.recharge', patch);
  const esPct = es ? num(es.params.pctPerSec) : 0;
  if (es && profile.energyShield > 0) ids.push('es.recharge');
  return {
    lifeRegen,
    esPerSec: (profile.energyShield * esPct) / 100, esPct, esDelaySec: es ? num(es.params.delaySec) : 0, resetOnLoss: es?.params.resetOnLoss === true,
    wardRegen: rec.wardRegen, ruleIds: ids,
  };
}

// Seconds until Energy Shield is full again, delay included.
export function esBackToFull(profile: DefenceProfile, lost: number, pack: MechanicsPack, patch: string = pack.patch): number | null {
  const r = recoveryRates(profile, pack, patch);
  if (r.esPerSec <= 0) return null;
  return lost > 0 ? r.esDelaySec + Math.min(lost, profile.energyShield) / r.esPerSec : 0;
}

// Recoup from one hit (never damage over time).
export function recoupAfterHit(profile: DefenceProfile, taken: Record<DmgType, number>, pack: MechanicsPack, patch: string = pack.patch): Recoup | null {
  const r = findRule(pack, 'recoup.default', patch);
  const spec = profile.recovery?.recoup ?? {};
  const overSec = r ? num(r.params.durationSec) : 0;
  if (!r || overSec <= 0) return null;
  let life = 0;
  for (const t of DAMAGE_TYPES) life += (Math.max(0, taken[t] ?? 0) * num(spec[t])) / 100;
  if (life <= 0) return null;
  return { life, overSec, perSec: life / overSec, ruleIds: ['recoup.default'] };
}

// Regeneration heals Life only, so it takes off at most the Life damage per second; under Ignite it counts once Energy Shield is gone.
export function ailmentRegen(
  profile: DefenceProfile, taken: Record<DmgType, number>, lifePerSec: number, durationSec: number, bypassEs: boolean, pack: MechanicsPack, patch: string = pack.patch,
): Regen {
  const rates = recoveryRates(profile, pack, patch);
  const ids = rates.ruleIds.filter((id) => id === 'recovery.life_regen' || (id === 'es.recharge' && !bypassEs));
  const perSec = rates.lifeRegen;
  if (perSec <= 0) return { perSec: 0, cut: 0, windowSec: 0, ruleIds: ids };
  let windowSec = durationSec;
  if (!bypassEs && profile.energyShield > 0) {
    const mult = num(findRule(pack, 'es.chaos_double', patch)?.params.esMultiplier) || 1;
    let drain = 0;
    for (const t of DAMAGE_TYPES) drain += (taken[t] ?? 0) * (t === 'chaos' ? mult : 1);
    windowSec = drain > 0 ? Math.max(0, durationSec - profile.energyShield / drain) : durationSec;
  }
  return { perSec, cut: windowSec * Math.min(perSec, lifePerSec), windowSec, ruleIds: ids };
}

export function regenNotes(on: boolean, regen: Regen, bypassEs: boolean, hasEs: boolean): string[] {
  if (!on) return ['Whole duration from full pools, with no regeneration or recharge'];
  const out: string[] = [];
  if (regen.perSec <= 0) out.push('Whole duration from full pools; no Life regeneration read');
  else if (regen.cut > 0) out.push(`Life regeneration of ${regen.perSec.toFixed(1)} per second is taken off for ${regen.windowSec.toFixed(1)} s`);
  else out.push('Energy Shield takes all of it, so Life regeneration has nothing to heal');
  if (!bypassEs && hasEs) out.push('Energy Shield does not recharge while this keeps hitting it');
  return out;
}
