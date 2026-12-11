// DX5b: the Damage over time card: its rows from real data, the rules-differ box, the apart line, the wiring and the styles.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from '../styles.css?raw';
import offenceSrc from '../OffenceView.tsx?raw';
import cardSrc from './DotCard.tsx?raw';
import constRaw from '../../../data/game/constants.json?raw';
import raw05 from '../../../data/mechanics/poe2-0.5-ea.json?raw';
import raw10 from '../../../data/mechanics/poe2-1.0.0.json?raw';
import rulesRaw from '../../../data/gems/gem-rules.json?raw';
import { loadPack } from '../defence/pack';
import type { ActiveEntry } from '../gemDataLib';
import type { GemRules } from '../gemRulesLib';
import { parseConstants } from '../minionDataLib';
import DotCard from './DotCard';
import { dotView } from './dotView';
import { makeBasis } from './enemyPick';
import type { GemSet } from './gemLoader';
import type { Offence } from './skills';
import { evaluate } from './useModel';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const C = parseConstants(constRaw)!;
// Path of Building 2's numbers as the saved 0.5 copy has them (OLD05) and as the 1.0 export has them (NEW10), fixed here so a test never depends on which copy the deploy loaded.
const OLD05 = {
  BaseIgniteDuration: 4,
  IgniteHitDamagePercentPerMinute: 1200,
  BasePoisonDuration: 2,
  PoisonHitDamagePercentPerMinute: 1200,
  BaseBleedingDuration: 5,
  BleedingHitDamagePercentPerMinute: 900,
};
const NEW10 = {
  ...OLD05,
  BaseIgniteDuration: 5,
  BasePoisonDuration: 4,
  BaseBleedingDuration: 8,
  BleedingHitDamagePercentPerMinute: 1800,
};
const P10 = loadPack(JSON.parse(raw10));
const P05 = loadPack(JSON.parse(raw05));
const RULES = (JSON.parse(rulesRaw) as GemRules).rules;
const ASH_SETS = [
  { label: 'Buff', flags: [], stats: [{ stat: 'herald_of_ash_overkill_threshold_%', values: 20 }] },
  {
    label: 'Explosion',
    flags: [],
    stats: [{ stat: 'herald_of_ash_burning_%_overkill_damage_per_minute', values: [1000, 1020, 1040, 1060] }],
  },
];
const SKILLS = SET.skills!.skills.map((s) => (s.name === 'Herald of Ash' ? { ...s, sets: ASH_SETS } : s));
const SETA = {
  ...SET,
  rules: [...SET.rules, ...RULES],
  skills: { ...SET.skills!, skills: SKILLS },
} as GemSet;
const props = { offence: OFFENCE, pool: POOL, ws: WS, cls: 'One Hand Mace', skills: SKILL_DATA, level: 80 };
function card(set: GemSet, pack = P10, consts: Record<string, number> = OLD05): string {
  return renderToStaticMarkup(
    createElement(DotCard, { ...props, set, tables: C.tables, pack, consts }),
  );
}
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('DX5b: the Damage over time card', () => {
  it("Jerry's build: Forge Hammer's ignite from Infernal Cry's fire, the chance, Herald of Ash, no bleed or poison", () => {
    const t = text(card(SETA));
    expect(t).toContain('Damage over time');
    expect(t).toContain('Ignite from Forge Hammer its fire, 303.0 a hit');
    expect(t).toContain('20% of the fire hit a second, only the strongest ignite counts 60.6 while ignited');
    expect(t).toContain('Ignite chance enemy level 80');
    expect(t).toContain('Herald of Ash burn is an ignite an ignite: does not stack');
    expect(t).toContain('no bleed or poison chance on your gems');
    expect(t).toContain('hits 156.2 + ignite 60.6 while ignited.');
  });
  it('the box follows the loaded Path of Building constants: shown where they differ, gone where they match', () => {
    const g = C.game;
    const same =
      g.BaseIgniteDuration === 5 &&
      g.IgniteHitDamagePercentPerMinute === 1200 &&
      g.BasePoisonDuration === 4 &&
      g.PoisonHitDamagePercentPerMinute === 1200 &&
      g.BaseBleedingDuration === 8 &&
      g.BleedingHitDamagePercentPerMinute === 1800;
    const html = card(SETA, P10, g);
    expect(html.includes('dx-differ')).toBe(!same);
    expect(text(html).includes('(rule differs)')).toBe(!same);
  });
  it('Path of Building on the 1.0 numbers: the rules agree and there is no box', () => {
    const html = card(SETA, P10, NEW10);
    expect(html).not.toContain('dx-differ');
    expect(text(html)).not.toContain('(rule differs)');
    expect(text(html)).toContain('Ignite from Forge Hammer');
  });
  it('rules differ: with the 0.5 constants on 1.0 Path of Building is behind; on 0.5 there is no box', () => {
    const t = text(card(SETA));
    expect(t).toContain(
      'bleeding lasts 5 s and bleeding deals 15% a second; the 1.0.0 rules say 5 s, 4 s, 8 s and 30%.',
    );
    expect(t).toContain('(rule differs)');
    expect(card(SETA, P05)).not.toContain('dx-differ');
  });
  it("a damage-over-time spell: Contagion's own 93.9 chaos a second, never added into the hit", () => {
    const sk = {
      effect: 'ContagionPlayer',
      name: 'Contagion',
      types: ['Spell', 'DamageOverTime', 'Chaos'],
      castTime: 1,
      levels: {},
      sets: [
        {
          label: 'Contagion',
          flags: ['spell'],
          stats: [
            { stat: 'base_skill_effect_duration', values: 5000 },
            { stat: 'base_chaos_damage_to_deal_per_minute', values: Array(19).fill(0).concat([5635]) },
          ],
        },
      ],
    } as unknown as ActiveEntry;
    const o = { ...OFFENCE, groups: [{ ...OFFENCE.groups[0], name: 'Contagion', level: 20 }] } as Offence;
    const b = makeBasis({ o, set: SET, pool: POOL, level: 80 });
    const r = evaluate({ skill: sk, level: 20, supports: [] }, undefined, RULES);
    const v = dotView(b, r, 'Contagion', { pack: P10, game: C.game, tables: C.tables })!;
    expect(v.rows[0]).toMatchObject({
      source: 'Contagion',
      sub: 'spell, level 20',
      rule: '5,635 chaos a minute for 5 s',
      value: '93.9',
    });
    expect(v.apart).toBe('Shown apart from hit DPS, never added in silently: hits 0.0 + Contagion 93.9.');
  });
  it('sits on the Offence tab after the other skills, and is plain JSX with its styles', () => {
    expect(offenceSrc).toContain('<DotCard offence={character.offence}');
    for (const c of ['.def .dx-dot td small {', '.def .dx-differ {']) expect(css).toContain(c);
    expect(cardSrc.split('\n').some((l) => l.trimEnd().endsWith('=>'))).toBe(false);
    expect(cardSrc.split('\n').filter((l) => /^\s*\/\//.test(l) && l.includes('<')).length).toBe(0);
  });
});
