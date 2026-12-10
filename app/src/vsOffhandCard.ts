// VS3: the tiles of the off hand card (mockups shots/P11-vs-shield-desktop.png and P11-vs-focus-quiver-desktop.png). Pure.
import type { DefOption } from './itemVsDefence';
import { delta, num } from './itemVsView';
import type { VsTile } from './itemVsView';

const pts = (a: number, b: number, unit: string): string | null => (a === b ? null : `${b > a ? '+' : '-'}${Math.abs(Math.round(b - a))}${unit}`);
// The tiles of the off hand card: block, the pool that moves most, then the skills of the slot (or the resistance that moves most) and a bow's damage.
export function offhandTiles(o: DefOption): VsTile[] {
  const h = o.offhand;
  if (!h) return [];
  const out: VsTile[] = [];
  if (h.block) out.push({ label: 'Block chance', value: h.block.next === null ? '?' : `${h.block.next}%`, was: `${h.block.now}%`, delta: h.block.next === null ? null : pts(h.block.now, h.block.next, '%'), up: (h.block.next ?? 0) >= h.block.now });
  const pools = [['Life', o.pools.life], ['Energy shield', o.pools.energyShield], ['Mana', o.pools.mana]] as const;
  const p = pools.reduce((x, y) => (Math.abs(y[1][1] - y[1][0]) > Math.abs(x[1][1] - x[1][0]) ? y : x));
  const pc = p[1][0] > 0 ? ((p[1][1] - p[1][0]) / p[1][0]) * 100 : null;
  out.push({ label: p[0], value: num(p[1][1]), was: num(p[1][0]), delta: p[1][1] === p[1][0] ? null : delta(pc), up: p[1][1] >= p[1][0] });
  if (h.skills.now.length || h.skills.next.length) {
    const d = h.skills.next.length - h.skills.now.length;
    out.push({ label: 'Skills from this slot', value: h.skills.next.join(', ') || 'none', was: h.skills.now.join(', ') || 'none', delta: d ? `${d > 0 ? '+' : '-'}${Math.abs(d)} skill${Math.abs(d) > 1 ? 's' : ''}` : null, up: d >= 0 });
  } else {
    const move = (x: DefOption['resists'][number]): number => Math.abs(x.next + x.overNext - x.now - x.overNow);
    const r = o.resists.reduce((x, y) => (move(y) > move(x) ? y : x));
    out.push({ label: `${r.type[0].toUpperCase()}${r.type.slice(1)} resistance`, value: `${r.next}%`, was: `${r.now}%`, delta: pts(r.now, r.next, ''), up: r.next >= r.now });
  }
  if (h.bow) out.push({ label: 'Bow damage a second', value: num(h.bow.next, 1), was: num(h.bow.now, 1), delta: h.bow.next === h.bow.now ? null : delta(h.bow.now > 0 ? (h.bow.next / h.bow.now - 1) * 100 : null), up: h.bow.next >= h.bow.now });
  return out;
}
