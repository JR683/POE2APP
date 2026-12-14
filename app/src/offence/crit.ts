// HIT3: critical hits on a weapon attack, the way Path of Building works them out. Chance: round(base x (1 + increased), 2), at most 100%.
// Bonus: the base bonus from the rules for the patch (crit.base_bonus) x (1 + increased bonus). The average hit is the hit x (1 + chance x bonus).
import { findRule } from '../defence/pack';
import type { MechanicsPack } from '../defence/types';
import type { AtkRow } from './attackView';
import { fmt } from './view';

export interface Crit {
  base: number;
  inc: number;
  chance: number;
  bonus: number;
  effect: number;
  never: boolean;
}

// The base crit bonus from the mechanics pack for the patch; undefined without the rule, so crits are then not counted.
export function critBonusOf(pack: MechanicsPack | null): number | undefined {
  const v = pack ? findRule(pack, 'crit.base_bonus')?.params.bonusPct : undefined;
  return typeof v === 'number' ? v : undefined;
}

// CRITW10: flat is the enemy's flat critical hit chance (Critical Weakness), added after the increased scaling; the total stays at most 100%.
// H2-1: sup = the crit supports: more chance, more bonus and added bonus (Pinpoint Critical, Overextend, Supercritical).
export interface CritSup { critMore: number; bonusMore: number; bonusAdd: number }
export type CritFlat = Crit & { flat?: number; sup?: CritSup };
export function critOf(base: number, inc: number, baseBonus: number, bonusInc: number, never = false, flat = 0, sup?: CritSup): CritFlat {
  const s = sup && (sup.critMore !== 1 || sup.bonusMore !== 1 || sup.bonusAdd) ? { critMore: sup.critMore, bonusMore: sup.bonusMore, bonusAdd: sup.bonusAdd } : undefined;
  const chance = never ? 0 : Math.min(100, Math.round((base * (1 + inc / 100) * (s?.critMore ?? 1) + flat) * 100) / 100);
  const bonus = (baseBonus + (s?.bonusAdd ?? 0)) * (1 + bonusInc / 100) * (s?.bonusMore ?? 1);
  return { base, inc, chance, bonus, effect: 1 + (chance / 100) * (bonus / 100), never, ...(flat ? { flat } : {}), ...(s ? { sup: s } : {}) };
}

const pct = (v: number): string => (v < 0 ? '\u2212' : '+') + String(Number(Math.abs(v).toFixed(2))) + '%';
// The "Critical hits" row of the attack card (mockup HIT-A).
export function critRow(c: CritFlat, hit: number): AtkRow {
  const sub = `weapon ${fmt(c.base, 2)}%${c.inc ? `, tree and gear ${pct(c.inc)} increased` : ''}${c.flat ? `, ${pct(c.flat)} Critical Weakness, added after` : ''}${c.sup ? ', crit supports counted' : ''}`;
  const fx: AtkRow['fx'] = c.never
    ? [{ text: 'cannot crit: a support says so', tone: 'nc' }]
    : [
        { text: `${fmt(c.chance, 2)}% chance`, tone: 'more' },
        { text: `${pct(c.bonus)} bonus damage`, tone: 'more' },
        { text: `average \u00d7${fmt(c.effect, 3)}`, tone: 'none' },
      ];
  return { gem: 'Critical hits', kind: '', sub, fx, hit: fmt(hit, 1), off: c.never };
}

// The crit line of the maths.
const t = (v: number): string => String(Number(v.toFixed(2)));
export function critText(c: CritFlat): string {
  const scaled = c.inc ? `${t(c.base)}% \u00d7 (1 ${c.inc < 0 ? '\u2212' : '+'} ${t(Math.abs(c.inc))}%)` : `${t(c.base)}%`;
  const sx = c.sup && c.sup.critMore !== 1 ? ' x ' + t(c.sup.critMore) + ' (supports)' : ''; // H2-1
  const inc = c.inc || c.flat || sx ? `${scaled}${sx}${c.flat ? ' + ' + t(c.flat) + '% (Critical Weakness)' : ''} = ` : '';
  return `critical hits: ${inc}${t(c.chance)}%; average \u00d7 (1 + ${t(c.chance)}% \u00d7 ${t(c.bonus)}%) = ${fmt(c.effect, 4)}`;
}
