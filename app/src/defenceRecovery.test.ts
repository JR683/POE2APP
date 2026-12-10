import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import cabra from './defence/__fixtures__/cabrakankan-shaman-80.json';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import type { ModLine } from './defence/mods';
import { loadPack } from './defence/pack';
import { buildDefenceView, defaultInput } from './defence/view';
import type { CharacterLike, DefenceView } from './defence/view';
import { AilmentCard, NotCalculatedCard, TraceCard } from './DefenceParts';
import { RecoveryCard } from './DefenceRecovery';

const one = loadPack(JSON.parse(raw10));
const L = (slot: string, item: string, line: string): ModLine => ({ slot, item, line });
const SHIFT = [L('Weapon 2 Swap, weapon set 2', 'N', '20% of Fire damage taken as Cold damage'), L('Weapon 2 Swap, weapon set 2', 'N', '20% of Lightning damage taken as Cold damage')];
const RECOUP = L('Body Armour', 'Morior Invictus', '20% of Damage taken Recouped as Life');
const mk = (f: unknown, mods: ModLine[]): DefenceView => {
  const ch = { ...(f as CharacterLike), defenceMods: mods };
  const r = buildDefenceView(ch, one, defaultInput(ch, one));
  if (!r.ok) throw new Error(r.reason);
  return r.view;
};
const html = (part: (p: { v: DefenceView }) => unknown, v: DefenceView) => renderToStaticMarkup(createElement(part as never, { v }));
const a = mk(rolow, [...SHIFT, RECOUP]);
const b = mk(rolow, SHIFT);

describe('D6b recovery in the view model', () => {
  it('rolow: regeneration, recharge and Recoup come from Path of Building, the pack and the item line', () => {
    const r = a.recovery!;
    expect([r.lifeRegen, r.lifeRegenPct, r.hasWard, r.esDelaySec, r.confidence]).toEqual([expect.closeTo(75.8, 1), expect.closeTo(4.0, 1), true, 4, 'community-tested']);
    expect(r.esPerSec).toBeCloseTo(a.pools.energyShield * 0.125, 6);
    expect(r.recoup).toMatchObject({ text: '20% of damage taken', overSec: 8 });
    expect(b.recovery!.recoup).toBeNull();
  });
  it('rolow Bleed, Poison and Ignite: regeneration is taken off, and the gross total stays', () => {
    const [bl, po, ig] = a.ailments;
    expect([bl.total, bl.net, bl.regenCut, bl.lifeLeft]).toEqual([expect.closeTo(1417.5, 1), expect.closeTo(1038.5, 1), expect.closeTo(379, 0), expect.closeTo(850.5, 1)]);
    expect([po.net, po.lifeLeft]).toEqual([expect.closeTo(173.1, 1), expect.closeTo(1715.9, 1)]);
    expect([ig.regenCut, ig.regenPerSec > 0, ig.esLeft]).toEqual([0, true, expect.closeTo(1042.3, 1)]);
  });
  it('cabrakankan: Bleed 1,310 becomes 1,225 and Poison 407 becomes 339', () => {
    const c = mk(cabra, [L('Body Armour', 'P', '+43% of Armour also applies to Elemental Damage')]);
    expect([c.ailments[0].net, c.ailments[1].net]).toEqual([expect.closeTo(1224.9, 1), expect.closeTo(338.8, 1)]);
  });
  it('the Recoup row is in the trace only when an item has the line; Not worked out yet has the new text', () => {
    const row = a.trace.find((t) => t.layer === 'Recoup')!;
    expect(row.change).toBe(`+${Math.round(a.example.taken * 0.2).toLocaleString('en-US')} Life over 8 s`);
    expect(row.why).toContain('damage taken, as Life (hits only)');
    expect(b.trace.some((t) => t.layer === 'Recoup')).toBe(false);
    expect(a.notCalculated[1]).toBe('Leech, flask and charm recovery, Energy Shield recharge speed mods, and Recoup from the passive tree (not in the Path of Building export)');
  });
});

describe('D6b recovery on screen', () => {
  it('the Recovery card shows the numbers, a community-tested badge and never Confirmed', () => {
    const t = html(RecoveryCard, a);
    for (const s of ['Life regeneration', '75.8/s', 'Shield back to full', 'Regen vs Bleed', 'Recoup, Life', '20% of damage taken', 'cf-community-tested']) expect(t).toContain(s);
    expect(t).not.toContain('cf-confirmed');
    const n = html(RecoveryCard, b);
    expect(n).not.toContain('Recoup, Life');
    expect(n).not.toContain('<dt>Recoup</dt>');
    expect(n).toContain('sum sum2');
  });
  it('the ailment table shows the net figure with the gross one in small text', () => {
    const t = html(AilmentCard, a);
    for (const s of ['was 1,418', 'regen =', 'Shield takes it, no regen', 'Energy Shield does not recharge while an Ignite keeps hitting it']) expect(t).toContain(s);
    expect(t).not.toContain('nothing regenerates');
    expect(html(TraceCard, a)).toContain('Recoup');
    expect(html(NotCalculatedCard, a)).toContain('Leech, flask and charm recovery');
  });
});
