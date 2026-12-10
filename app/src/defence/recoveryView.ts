// D6b: the numbers for the Recovery card and the Recoup row of the trace. Engine maths is in recovery.ts.
import { ruleNote } from './accuracy';
import type { RuleNote } from './accuracy';
import { findRule, rollup } from './pack';
import { esBackToFull, recoupAfterHit, recoveryRates } from './recovery';
import { DAMAGE_TYPES } from './types';
import type { Confidence, DefenceProfile, DmgType, MechanicsPack } from './types';

export interface RecoveryView {
  lifeRegen: number; lifeRegenPct: number; esPerSec: number; esPct: number; esDelaySec: number; hasEs: boolean;
  wardRegen: number; hasWard: boolean; esLost: number; esBackToFull: number | null; bleedPerSec: number | null;
  recoup: { text: string; overSec: number; life: number; perSec: number } | null; // null: no Recoup line on the items
  confidence: Confidence; rules: RuleNote[];
}
export interface RecoupRow { stage: number; layer: string; change: string; why: string; applies: boolean; rules: RuleNote[] }
interface Hit { taken: Record<DmgType, number>; total: number; esLeft: number }

const fmt = (x: number) => Math.round(x).toLocaleString('en-US');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const trim = (x: number) => String(Number(x.toFixed(1)));

export function buildRecovery(profile: DefenceProfile, pack: MechanicsPack, hit: Hit, bleedPerSec: number | null): { view: RecoveryView | null; row: RecoupRow | null } {
  if (!findRule(pack, 'es.recharge') && !findRule(pack, 'recovery.life_regen')) return { view: null, row: null };
  const r = recoveryRates(profile, pack);
  const spec = profile.recovery?.recoup ?? {};
  const on = DAMAGE_TYPES.filter((t) => (spec[t] ?? 0) > 0);
  const rc = recoupAfterHit(profile, hit.taken, pack);
  const same = on.length === DAMAGE_TYPES.length && on.every((t) => spec[t] === spec[on[0]]);
  const text = same ? `${trim(spec[on[0]]!)}% of damage taken` : `damage taken: ${on.map((t) => `${cap(t)} ${trim(spec[t]!)}%`).join(', ')}`;
  const ids = [...r.ruleIds, ...(on.length ? ['recoup.default'] : [])];
  const rules = [...new Set(ids)].sort().map((i) => ruleNote(pack, i)).filter((n): n is RuleNote => n !== null);
  const lost = Math.max(0, profile.energyShield - hit.esLeft);
  const overSec = rc?.overSec ?? Number(findRule(pack, 'recoup.default')?.params.durationSec ?? 0);
  const view: RecoveryView = {
    lifeRegen: r.lifeRegen, lifeRegenPct: profile.life > 0 ? (r.lifeRegen / profile.life) * 100 : 0, esPerSec: r.esPerSec, esPct: r.esPct, esDelaySec: r.esDelaySec, hasEs: profile.energyShield > 0,
    wardRegen: r.wardRegen, hasWard: profile.ward > 0 && r.wardRegen > 0, esLost: lost, esBackToFull: profile.energyShield > 0 ? esBackToFull(profile, lost, pack) : null, bleedPerSec,
    recoup: on.length ? { text, overSec, life: rc?.life ?? 0, perSec: rc?.perSec ?? 0 } : null,
    confidence: rollup(ids.map((i) => findRule(pack, i)?.confidence).filter((c): c is Confidence => c !== undefined)), rules,
  };
  const row: RecoupRow | null = rc && hit.total > 0 ? {
    stage: 10, layer: 'Recoup', change: `+${fmt(rc.life)} Life over ${rc.overSec} s`, applies: true,
    why: `${trim((rc.life / hit.total) * 100)}% of the ${fmt(hit.total)} damage taken, as Life (hits only)`, rules: ['recoup.default'].map((i) => ruleNote(pack, i)).filter((n): n is RuleNote => n !== null),
  } : null;
  return { view, row };
}
