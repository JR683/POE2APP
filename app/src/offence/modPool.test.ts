// O7b1: one mod pool from the passive tree and gear, and what the sources card will show. Fixture: sources.fixture.ts (real 1.0.0 nodes).
import { describe, expect, it } from 'vitest';
import { buildModPool, gearCounts, loadTicks, pickPool, saveTicks } from './modPool';
import { mainSkillUse } from './skillMaths';
import type { Offence } from './skills';
import { A, C, INF, MODS, NOVA, O, SET, TREE } from './sources.fixture';
import { buildSourcesView } from './sourcesView';
import { evaluate } from './useModel';

const view = (c: typeof C | { offence: Offence }, ticks: string[] = []) => buildSourcesView(mainSkillUse(O, SET, A), SET, buildModPool(c, TREE, MODS), ticks, A);

describe('mod pool from tree and gear (O7b1)', () => {
  it('reads allocated nodes and worn gear, not flasks or the other weapon set', () => {
    const p = buildModPool(C, TREE, MODS);
    expect([p.nodes, p.missing, p.items]).toEqual([9, 1, 4]);
    expect(gearCounts('Weapon 1 Swap', 1)).toBe(false);
    expect(gearCounts('Charm 2', 1)).toBe(false);
    const m = pickPool(p.lines, NOVA.types, 'spell');
    expect(m.inc.cold).toBe(67);
    expect(m.inc.fire).toBe(45);
    expect(m.speedInc).toBe(11);
    expect(pickPool(p.lines, NOVA.types, 'spell', [INF]).inc.cold).toBe(102);
  });
  it('feeds evaluate, and no pool keeps the gem numbers', () => {
    const pool = pickPool(buildModPool(C, TREE, MODS).lines, NOVA.types, 'spell');
    const r = evaluate({ skill: NOVA, level: 20, supports: [], pool }, A, SET.rules);
    expect(r.perHit).toBeCloseTo(273.045, 3);
    expect(r.usesPerSecond).toBeCloseTo(1.11, 6);
    expect(evaluate({ skill: NOVA, level: 20, supports: [] }, A, SET.rules).perHit).toBe(163.5);
  });
  it('saves the ticks on the device', () => {
    const box: Record<string, string> = {};
    const store = { getItem: (k: string) => box[k] ?? null, setItem: (k: string, v: string) => void (box[k] = v) };
    saveTicks([INF], store);
    expect(loadTicks(store)).toEqual([INF]);
    expect(loadTicks(null)).toEqual([]);
  });
});

describe('sources view (O7b1, mockups O7-B bar and O7-A table)', () => {
  it('splits the increased damage and fills the table', () => {
    const v = view(C);
    expect(v.sub).toBe('Increased damage added up, by source (total +67%)');
    expect(v.bar.map((b) => b.label)).toEqual(['Passive tree +32%', 'Gear +35%']);
    expect(v.rows[0].speed).toBe('163.5 base');
    expect(v.rows[1].more).toBe('\u00d70.7');
    expect(v.rows[2].sub).toContain('9 nodes');
    expect(v.rows[2].sub).toContain('2 need a condition');
    expect(v.rows[3].sub).toContain('4 items');
    expect(v.total.inc).toBe('+67% increased damage');
    expect(v.total.speed).toBe('+11% cast speed');
  });
  it('works out the hit with tree and gear', () => {
    expect(view(C).hit[1]).toBe('191.1');
    expect(view(C).hit[2]).toContain('was 114.5 with gems only');
    expect(view(C).hit[2]).toContain('one enemy 212.2');
    expect(view(C, [INF]).hit[1]).toBe('231.2');
  });
  it('lists conditions, unknown lines and what waits', () => {
    const v = view(C);
    expect(v.conditions.map((c) => c.line)).toContain(INF);
    expect(v.conditions.every((c) => !c.on)).toBe(true);
    expect(v.unknown).toEqual([]); // H1-2: the Herald line is counted, for Herald skills only
    expect(v.later).not.toContain('critical hits'); // H2-2: the spell crit lines are counted
    expect(v.later).not.toContain('gem levels (1 line)');
    expect(v.notes.join(' ')).toContain('1 allocated passives are not');
  });
  it('tells an old import to import again', () => {
    const v = view({ offence: O });
    expect(v.notes.join(' ')).toContain('before gear lines were kept');
    expect(v.notes.join(' ')).toContain('before the passive tree was kept');
    expect(v.rows[3].sub).toBe('not in this import');
  });
});
