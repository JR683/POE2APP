import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../data/mechanics/poe2-1.0.0.json?raw';
import rolow from './defence/__fixtures__/rolow-titan-80.json';
import { loadPack } from './defence/pack';
import { buildDefenceView, defaultInput } from './defence/view';
import type { CharacterLike, DefenceView } from './defence/view';
import { AilmentCard, ArmourCard, AvoidCard, MaxHitCard, MaxHitTiles, NotCalculatedCard, PoolsCard, ResistCard, TraceCard } from './DefenceParts';

const pack = loadPack(JSON.parse(raw10));
const ch = rolow as unknown as CharacterLike;
const r = buildDefenceView(ch, pack, defaultInput(ch, pack));
if (!r.ok) throw new Error(r.reason);
const v: DefenceView = r.view;
const html = (part: (p: { v: DefenceView }) => unknown) => renderToStaticMarkup(createElement(part as never, { v }));

describe('D3b2 defence cards', () => {
  it('shows the max hit table, the tiles and the weakest type', () => {
    const t = html(MaxHitCard);
    expect(t).toContain('Biggest hit you survive');
    expect(t).toContain('4,725');
    expect(t).toContain('Weakest: Chaos');
    const tiles = html(MaxHitTiles);
    expect(tiles.match(/class="tile[ "]/g)).toHaveLength(5);
    expect(tiles).toContain('tile weak');
  });
  it('marks Poison and Ignite as unverified and traces the extra reduction to Path of Building', () => {
    const a = html(AilmentCard);
    const rows = a.split('<tbody>')[1].split('<tr').filter((s) => /Poison|Ignite/.test(s));
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(row).toContain('cf-unverified');
    expect(a).toContain('Bleed');
    expect(html(ArmourCard)).toContain('Derived from Path of Building&#x27;s total');
  });
  it('renders pools, resists and avoidance with the numbers from the view', () => {
    expect(html(PoolsCard)).toContain('1,889');
    expect(html(ResistCard)).toContain('Lightning');
    expect(html(AvoidCard)).toContain('Worst case');
    expect(html(NotCalculatedCard)).toContain('Not worked out yet');
    const trace = html(TraceCard);
    expect(trace).toContain('Layer by layer, for the 945 physical hit');
    expect(trace).not.toMatch(/\d\.\d{4,}/);
  });
});
