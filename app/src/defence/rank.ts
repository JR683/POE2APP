// D7: the defence ranking. Pure: it only re-orders and explains numbers the defence view already worked out (max hits, resistances,
// Armour, avoidance, pools, recovery, thresholds). Nothing here is a new game formula.
import type { DmgType } from './types';
import type { DefenceView } from './view';

export interface TypeRank { type: DmgType; hit: number; pctOfBest: number; why: string; weakest: boolean }
export interface LayerRank { id: string; label: string; pct: number; kind: 'reduces' | 'chance' }
export interface DefenceRank {
  types: TypeRank[]; layers: LayerRank[]; pools: { label: string; pct: number }[]; fixFirst: string; extras: { label: string; value: string }[];
}

// Same line as the Recommendations tab: a weakest max hit at 90% of the best or more is not worth flagging.
export const SIMILAR_PCT = 90;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const n = (x: number): string => Math.round(x).toLocaleString('en-US');
const r1 = (x: number): string => String(Number(x.toFixed(1)));

function whyOf(v: DefenceView, t: DmgType): string {
  if (t === 'physical') return 'Armour cuts about ' + r1(v.armour.reductionPct) + '% of a ' + n(v.input.size) + ' hit' + (v.armour.extraPdr > 0 ? ', plus ' + r1(v.armour.extraPdr) + '% extra physical reduction' : '');
  const x = v.resists.find((q) => q.type === t);
  if (!x) return 'No resistance row for this type';
  return 'Resistance ' + x.shown + '% of a ' + x.max + '% cap' + (x.maxAssumed ? ' (cap assumed)' : '') + (x.penetration ? ', enemy penetration ' + x.penetration + '%' : '');
}

export function buildDefenceRank(v: DefenceView, th: { stun: number; ailment: number } | null = null): DefenceRank {
  const best = Math.max(0, ...v.maxHits.map((m) => m.hit));
  const types: TypeRank[] = [...v.maxHits].sort((a, b) => a.hit - b.hit).map((m, i) => ({ type: m.type, hit: m.hit, pctOfBest: best > 0 ? (m.hit / best) * 100 : 100, why: whyOf(v, m.type), weakest: i === 0 }));
  const w = types[0];
  const b = types[types.length - 1];
  const fixFirst = !w || best <= 0 ? 'No max hit numbers yet.'
    : w.pctOfBest >= SIMILAR_PCT ? 'Your five max hits are within ' + (100 - SIMILAR_PCT) + '% of each other, so no single type stands out.'
      : cap(w.type) + ' is your weakest hit: ' + n(w.hit) + ', ' + Math.round(w.pctOfBest) + '% of your best (' + cap(b.type) + ' ' + n(b.hit) + '). ' + w.why + '.';
  const layers: LayerRank[] = [{ id: 'armour', label: 'Armour (physical hits)', pct: v.armour.reductionPct, kind: 'reduces' }];
  const res = v.input.type === 'physical' ? undefined : v.resists.find((q) => q.type === v.input.type);
  if (res) layers.push({ id: 'resist', label: 'Resistance (' + cap(res.type) + ')', pct: res.shown, kind: 'reduces' });
  layers.push({ id: 'evade', label: 'Evade', pct: v.avoid.evadePct, kind: 'chance' }, { id: 'deflect', label: 'Deflect', pct: v.avoid.deflectPct, kind: 'chance' }, { id: 'block', label: 'Block', pct: v.avoid.blockPct, kind: 'chance' });
  layers.sort((a, c) => c.pct - a.pct);
  const total = v.pools.total;
  const pools = ([['Life', v.pools.life], ['Energy Shield', v.pools.energyShield], ['Ward', v.pools.ward]] as [string, number][]).filter(([, x]) => x > 0 && total > 0).map(([label, x]) => ({ label, pct: (x / total) * 100 }));
  const extras: DefenceRank['extras'] = [];
  const rc = v.recovery;
  if (rc && rc.lifeRegen > 0) extras.push({ label: 'Life regeneration', value: n(rc.lifeRegen) + ' per second (' + r1(rc.lifeRegenPct) + '% of Life)' });
  if (rc && rc.hasEs) extras.push({ label: 'Energy Shield recharge', value: n(rc.esPerSec) + ' per second after ' + r1(rc.esDelaySec) + ' s' });
  if (rc && rc.recoup) extras.push({ label: 'Recoup', value: rc.recoup.text + ' over ' + rc.recoup.overSec + ' s' });
  const bh = v.avoid.byHit; // H5: only worth a line when the hit types differ
  if (bh.some((h) => h.evadePct !== bh[0].evadePct || h.blockPct !== bh[0].blockPct)) extras.push({ label: 'By hit type', value: bh.map((h) => h.label + ' evade ' + r1(h.evadePct) + '%, block ' + r1(h.blockPct) + '%').join('; ') });
  if (th) extras.push({ label: 'Stun Threshold', value: n(th.stun) }, { label: 'Ailment Threshold', value: n(th.ailment) });
  return { types, layers, pools, fixFirst, extras };
}
