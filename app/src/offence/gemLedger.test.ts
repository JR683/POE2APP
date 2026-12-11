// O8b: the gem checks kept on this device, the Gem checks counts and rows, the save on a match, and the script.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import applySrc from '../../scripts/apply-gem-checks.mjs?raw';
import type { VerifiedEntry } from '../gemRulesLib';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import { gemChecks, ledgerIds } from './gemChecks';
import {
  LEDGER_KEY,
  addMatch,
  exportChecks,
  loadChecks,
  mergeChecks,
  parseChecks,
  saveChecks,
} from './gemLedger';
import type { GemSet } from './gemLoader';
import PobCheckPart from './PobCheckCard';
import { pobCheck } from './pobCheck';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const ids = ledgerIds(OFFENCE, SET, 'Forge Hammer');
const PRINTS: Record<string, string> = Object.fromEntries(ids.map((id) => [id, `fp-${id}`]));
const SETP = { ...SET, gems: { ...SET.gems!, prints: PRINTS } } as GemSet;
const entry = (gem: string, fingerprint = `fp-${gem}`): VerifiedEntry => ({
  gem,
  fingerprint,
  how: 'matched Path of Building within 1% (Forge Hammer)',
  checkedAt: '2026-12-11',
  patch: '0.5.5.10',
});
function memStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}
const SUPS = [{ ...OFFENCE.groups[0], supports: ['Brutality', 'Stun II'] }, ...OFFENCE.groups.slice(1)];
const O2 = { ...OFFENCE, groups: SUPS } as Offence;
function basis(o: Offence, set: GemSet) {
  return makeBasis({
    o,
    set,
    pool: POOL,
    pick: { enemy: 'boss', ticks: [] },
    level: 80,
    armourK: 10,
    weapon: WS?.damage,
  });
}

describe('O8b: the device ledger', () => {
  it('exports and reads back numbers and names only, and rejects other files', () => {
    const text = exportChecks([entry('G/ForgeHammerPlayer')]);
    expect(JSON.parse(text)).toMatchObject({ schema: 1, kind: 'poe2app-gem-checks' });
    expect(parseChecks(text)).toEqual([entry('G/ForgeHammerPlayer')]);
    expect(parseChecks('{"schema":2,"entries":[]}')).toBeNull();
    expect(parseChecks('not json')).toBeNull();
    expect(parseChecks('{"schema":1,"entries":[{"gem":"x"}]}')).toEqual([]);
  });
  it('merges one entry per gem: added, replaced, or the same again', () => {
    const a = entry('A');
    const m = mergeChecks([a], [a, entry('B'), entry('A', 'new')]);
    expect([m.added, m.replaced, m.entries.map((e) => e.fingerprint)]).toEqual([1, 1, ['new', 'fp-B']]);
  });
  it('a match saves the covered gems that have a fingerprint, in its own browser key', () => {
    const m = addMatch([], [...ids, 'G/NoPrint'], PRINTS, 'how', '2026-12-11', '0.5.5.10');
    expect(m.added).toBe(8);
    const st = memStore();
    saveChecks(m.entries, st);
    expect([...st.m.keys()]).toEqual([LEDGER_KEY]);
    expect(loadChecks(st)).toHaveLength(8);
    expect(loadChecks(null)).toEqual([]);
  });
});

describe('O8b: the Gem checks block', () => {
  it("Jerry's kind of build: tiles and one row per gem or group, with why", () => {
    const v = gemChecks(basis(O2, SETP), 'Forge Hammer', true, []);
    expect(v.patch).toBe('0.5.5.10');
    expect(v.tiles.map((t) => [t.label, t.value])).toEqual([
      ['Checked', 0],
      ['Unverified', 8],
      ['Changed', 0],
      ['Not counted here', 4],
    ]);
    expect(v.rows.map((r) => [r.names.join(', '), r.kind, r.status])).toEqual([
      ['Forge Hammer', 'skill', 'unverified'],
      ['Brutality, Stun II', 'supports', 'nc'],
      ['Infernal Cry', 'warcry', 'unverified'],
      ['Seismic Cry', 'warcry', 'unverified'],
      ['Herald of Ice', 'herald', 'unverified'],
      ['Herald of Ash', 'herald', 'nc'],
      ['Blasphemy, Vulnerability', 'curse aura and curse', 'unverified'],
      ['Repulsion', 'curse', 'nc'],
    ]);
    expect(v.rows[1].why).toBe('supports on weapon attacks are not counted yet');
    expect(v.rows[2].why).toBe(
      'no build has matched it yet; Combust can never be checked (Path of Building does not count it)',
    );
    expect(v.rows[6].why).toBe('no build has matched them yet');
    expect(v.rows[7].why).toBe('Fragility is not worked out yet');
  });
  it('a checked gem, and a gem whose data changed after its check', () => {
    const dev = [entry('G/ForgeHammerPlayer'), entry('G/SeismicCryPlayer', 'old')];
    const v = gemChecks(basis(OFFENCE, SETP), 'Forge Hammer', true, dev);
    expect(v.tiles.map((t) => t.value)).toEqual([1, 6, 1, 2]);
    expect(v.rows[0]).toMatchObject({ status: 'checked', why: 'matched Path of Building on 2026-12-11' });
    expect(v.rows.find((r) => r.names[0] === 'Seismic Cry')?.status).toBe('changed');
  });
});

describe('O8b: the save on a match and the script', () => {
  it('a match carries the gems to save; anything else saves nothing', () => {
    const b = basis(OFFENCE, SETP);
    const r = attackView(
      damageUse(OFFENCE, SETP).use,
      b,
      { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace' },
      'one',
    )!.result;
    const stats = { AverageHit: 1098.5, Speed: 0.125, TotalDPS: 137.3 };
    const o = { ...OFFENCE, stats, enemy: { boss: 'Pinnacle', level: 83 } } as Offence;
    const v = pobCheck({ o, set: SETP, name: 'Forge Hammer', r, missing: [], level: 80, armourK: 10 });
    expect(v.match).toBe(true);
    expect(v.save).toMatchObject({
      ids,
      patch: '0.5.5.10',
      how: 'matched Path of Building within 1% (Forge Hammer)',
    });
    const html = renderToStaticMarkup(createElement(PobCheckPart, { v }));
    expect(html).toContain('Saved on this device: 8 gems.');
    const no = pobCheck({
      o,
      set: SETP,
      name: 'Forge Hammer',
      r,
      missing: ['critical hits'],
      level: 80,
      armourK: 10,
    });
    expect(no.save).toBeNull();
  });
  it('apply-gem-checks.mjs merges into data/gems/verified.json with the same ledger code', () => {
    expect(applySrc).toContain("from '../src/offence/gemLedger.ts'");
    expect(applySrc).toContain("join(root, 'data', 'gems', 'verified.json')");
    expect(applySrc).not.toMatch(/fetch\(|https?:/);
  });
});
