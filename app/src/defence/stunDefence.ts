// D4: Stun Threshold and ailment thresholds of the player, from the mechanics pack and the worn gear lines. Pure; nothing is fetched or guessed.
import { findRule } from './pack';
import type { MechanicsPack } from './types';
import type { GearItem } from '../gear';

export interface ThresholdMods { stunFlat: number; stunInc: number; ailFlat: number; ailInc: number; stunEs: number; ailEs: number; lines: string[] } // stunEs and ailEs: percent of maximum Energy Shield added to the flat part (D8)
export interface Thresholds {
  life: number; stunBase: number; stun: number; ailmentBase: number; ailment: number; mods: ThresholdMods;
  heavyStun: { scale: number; sec: number } | null; freeze: { scale: number; sec: number } | null;
  shock: { perFactor: number; takenIncPct: number; sec: number } | null; chill: { minPct: number; maxPct: number } | null;
}

const SKIP = /^(Flask|Charm)/i;
const NUM = '([+-]?[0-9]+(?:[.][0-9]+)?)';
const FLAT_STUN = new RegExp('^' + NUM + ' to Stun Threshold$', 'i');
const FLAT_BOTH = new RegExp('^' + NUM + ' to Stun and Ailment Threshold$', 'i');
const FLAT_AIL = new RegExp('^' + NUM + ' to (?:Elemental )?Ailment Threshold$', 'i');
const INC_STUN = new RegExp('^' + NUM + '% (increased|reduced) Stun Threshold$', 'i');
const INC_BOTH = new RegExp('^' + NUM + '% (increased|reduced) Stun and Ailment Threshold$', 'i');
const INC_AIL = new RegExp('^' + NUM + '% (increased|reduced) (?:Elemental )?Ailment Threshold$', 'i');
const ES_STUN = new RegExp('^Add ' + NUM + '% of maximum Energy Shield to your Stun Threshold$', 'i');
const ES_AIL = new RegExp('^Add ' + NUM + '% of maximum Energy Shield to your Ailment Threshold$', 'i');

const tidy = (s: string): string => {
  let out = '';
  let skip = false;
  for (const ch of s) {
    if (ch === '(') skip = true;
    else if (ch === ')') skip = false;
    else if (!skip) out += ch;
  }
  return out.split(' ').filter((w) => w.length > 0).join(' ');
};

// Reads the Stun Threshold and Ailment Threshold lines of one item. Returns null when the line is not one of them.
export function thresholdLine(text: string): Partial<ThresholdMods> | null {
  const line = tidy(text);
  let m = FLAT_STUN.exec(line);
  if (m) return { stunFlat: Number(m[1]) };
  m = FLAT_BOTH.exec(line);
  if (m) return { stunFlat: Number(m[1]), ailFlat: Number(m[1]) };
  m = FLAT_AIL.exec(line);
  if (m) return { ailFlat: Number(m[1]) };
  m = INC_STUN.exec(line);
  if (m) return { stunInc: Number(m[1]) * (m[2].toLowerCase() === 'reduced' ? -1 : 1) };
  m = INC_BOTH.exec(line);
  if (m) return { stunInc: Number(m[1]) * (m[2].toLowerCase() === 'reduced' ? -1 : 1), ailInc: Number(m[1]) * (m[2].toLowerCase() === 'reduced' ? -1 : 1) };
  m = INC_AIL.exec(line);
  if (m) return { ailInc: Number(m[1]) * (m[2].toLowerCase() === 'reduced' ? -1 : 1) };
  m = ES_STUN.exec(line);
  if (m) return { stunEs: Number(m[1]) };
  m = ES_AIL.exec(line);
  if (m) return { ailEs: Number(m[1]) };
  return null;
}

export const isThresholdLine = (text: string): boolean => thresholdLine(text) !== null;

// Sums the threshold lines of the worn items. Flasks and charms are left out, as they only apply while used.
export function gearThresholdMods(gear: GearItem[] | undefined): ThresholdMods {
  const out: ThresholdMods = { stunFlat: 0, stunInc: 0, ailFlat: 0, ailInc: 0, stunEs: 0, ailEs: 0, lines: [] };
  for (const g of gear ?? []) {
    if (SKIP.test(g.slot)) continue;
    for (const l of g.lines) {
      const t = thresholdLine(l.text);
      if (!t) continue;
      out.stunFlat += t.stunFlat ?? 0;
      out.stunInc += t.stunInc ?? 0;
      out.ailFlat += t.ailFlat ?? 0;
      out.ailInc += t.ailInc ?? 0;
      out.stunEs += t.stunEs ?? 0;
      out.ailEs += t.ailEs ?? 0;
      out.lines.push(l.text);
    }
  }
  return out;
}

const num = (pack: MechanicsPack, id: string, key: string): number | null => {
  const v = findRule(pack, id)?.params[key];
  return typeof v === 'number' ? v : null;
};

// Stun Threshold = (Life x stunLifeFactor + flat) x (1 + increased %), Ailment Threshold the same with lifeFactor. Null when the pack lacks the rule.
export function thresholds(life: number, mods: ThresholdMods, pack: MechanicsPack, es = 0): Thresholds | null {
  const stunF = num(pack, 'thresh.player_ailment', 'stunLifeFactor');
  const ailF = num(pack, 'thresh.player_ailment', 'lifeFactor');
  if (stunF === null || ailF === null || !(life > 0)) return null;
  const stunBase = life * stunF;
  const ailmentBase = life * ailF;
  const stunEsAdd = (es * mods.stunEs) / 100;
  const ailEsAdd = (es * mods.ailEs) / 100;
  const pair = (id: string, a: string, b: string): [number, number] | null => {
    const x = num(pack, id, a);
    const y = num(pack, id, b);
    return x === null || y === null ? null : [x, y];
  };
  const hs = pair('heavystun.player', 'playerScale', 'playerSec');
  const fz = pair('freeze.buildup', 'playerScale', 'playerSec');
  const ch = pair('chill.magnitude', 'minPct', 'maxPct');
  const sp = num(pack, 'shock.chance', 'perThresholdFactor');
  const st = num(pack, 'shock.chance', 'takenIncPct');
  const ss = num(pack, 'shock.chance', 'playerSec');
  return {
    life, stunBase, stun: Math.max(0, (stunBase + mods.stunFlat + stunEsAdd) * (1 + mods.stunInc / 100)),
    ailmentBase, ailment: Math.max(0, (ailmentBase + mods.ailFlat + ailEsAdd) * (1 + mods.ailInc / 100)), mods,
    heavyStun: hs ? { scale: hs[0], sec: hs[1] } : null,
    freeze: fz ? { scale: fz[0], sec: fz[1] } : null,
    shock: sp !== null && st !== null && ss !== null ? { perFactor: sp, takenIncPct: st, sec: ss } : null,
    chill: ch ? { minPct: ch[0], maxPct: ch[1] } : null,
  };
}
