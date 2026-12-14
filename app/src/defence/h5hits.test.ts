// H5: Path of Building's evade chance by hit type (melee, projectile, spell, spell projectile) and spell block, read into the defence profile,
// used for hits of that type, shown on the Evade, Deflect, Block card and in the Defence ranking when they differ.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { AvoidCard } from '../DefenceParts';
import rolow from './__fixtures__/rolow-titan-80.json';
import { avoidance } from './avoidance';
import { loadPack } from './pack';
import { profileFromPob } from './profile';
import { buildDefenceRank } from './rank';
import type { DamageEvent, HitSource } from './types';
import { buildDefenceView, defaultInput } from './view';
import type { CharacterLike } from './view';

const pack = loadPack(JSON.parse(raw10));
const ch = rolow as unknown as CharacterLike;
const D = ch.defence as Record<string, number>;
const MIXED = { ...D, EvadeChance: 25, MeleeEvadeChance: 30, ProjectileEvadeChance: 20, SpellEvadeChance: 10, SpellProjectileEvadeChance: 5, EffectiveBlockChance: 40, EffectiveSpellBlockChance: 15 };
const OLD: Record<string, number> = { ...D };
for (const k of ['MeleeEvadeChance', 'ProjectileEvadeChance', 'SpellEvadeChance', 'SpellProjectileEvadeChance', 'EffectiveSpellBlockChance']) delete OLD[k];
const hit = (source?: HitSource, accuracy?: number): DamageEvent => ({ kind: 'hit', damage: { physical: 1000 }, ...(source ? { source } : {}), ...(accuracy !== undefined ? { enemy: { accuracy } } : {}) });
const view = (defence: Record<string, number>, accuracy: number | null = null) => {
  const c = { ...ch, defence };
  const r = buildDefenceView(c, pack, { ...defaultInput(c, pack), accuracy });
  if (!r.ok) throw new Error(r.reason);
  return r.view;
};

describe('H5: evade and block by hit type', () => {
  it('reads the per hit type numbers from the Path of Building export, and nothing when an older export lacks them', () => {
    const p = profileFromPob(MIXED, pack);
    expect([p.evadeBy, p.spellBlockPct]).toEqual([{ melee: 30, projectile: 20, spell: 10, spellProjectile: 5 }, 15]);
    expect(p.origin.spellBlockPct).toBe('PoB stat EffectiveSpellBlockChance');
    const o = profileFromPob(OLD, pack);
    expect([o.evadeBy, o.spellBlockPct]).toEqual([undefined, undefined]);
    expect(o.assumptions.join(' ')).not.toContain('SpellEvadeChance');
  });
  it('a hit of one type uses its own evade, and spell hits use spell block', () => {
    const p = profileFromPob(MIXED, pack);
    const a = (s?: HitSource) => [avoidance(p, hit(s), pack).evadePct, avoidance(p, hit(s), pack).blockPct];
    expect([a(), a('melee'), a('projectile'), a('spell'), a('spellProjectile')]).toEqual([[25, 40], [30, 40], [20, 40], [10, 15], [5, 15]]);
    expect(avoidance(p, hit('spell'), pack).notes).toContain("Evade 10% against spell hits is Path of Building's number");
    expect(avoidance(p, hit('spell', 500), pack).evadePct).toBeCloseTo(avoidance(p, hit(undefined, 500), pack).evadePct, 9);
    expect(avoidance(p, hit('spell', 500), pack).blockPct).toBe(15);
  });
  it('the defence view has one row a hit type, with its expected damage', () => {
    const v = view(MIXED);
    expect(v.avoid.byHit.map((h) => [h.label, h.evadePct, h.blockPct])).toEqual([['Melee', 30, 40], ['Projectile', 20, 40], ['Spell', 10, 15], ['Spell projectile', 5, 15]]);
    const m = v.avoid.byHit[0];
    expect(m.expected).toBeCloseTo(v.avoid.worst * (m.landsPct / 100), 6);
    expect(view(OLD).avoid.byHit).toEqual([]);
  });
  it('the Evade, Deflect, Block card lists them', () => {
    const h = renderToStaticMarkup(createElement(AvoidCard, { v: view(MIXED) }));
    for (const t of ['By hit type, from Path of Building', 'Melee hits', 'Spell projectile hits', 'Spell hits</dt><dd>evade 10.0%, block 15%']) expect(h).toContain(t);
    expect(renderToStaticMarkup(createElement(AvoidCard, { v: view(OLD) }))).not.toContain('By hit type');
  });
  it('the Defence ranking adds them only when the hit types differ', () => {
    const k = buildDefenceRank(view(MIXED)).extras.find((x) => x.label === 'By hit type');
    expect(k?.value).toBe('Melee evade 30%, block 40%; Projectile evade 20%, block 40%; Spell evade 10%, block 15%; Spell projectile evade 5%, block 15%');
    expect(buildDefenceRank(view(D)).extras.some((x) => x.label === 'By hit type')).toBe(false);
  });
});
