// HIT1: Leap Slam level 9 with Stun II, Crater, Aftershock II and Concussive Runes on Sadist's Mercy (1.86 a second).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ActiveEntry, SupportEntry } from '../gemDataLib';
import { classifyStat } from '../gemRulesLib';
import type { SkillData } from '../skillDataLib';
import { attackView } from './attackView';
import { makeBasis } from './enemyPick';
import type { GemSet } from './gemLoader';
import OtherPanel from './OtherCards';
import { attackMissing } from './pobCheck';
import { addedAttackMs, mainSkillUse, skillHit } from './skillMaths';
import type { Offence } from './skills';
import { buildOffenceView } from './view';
import { BASES, INDEX, OFFENCE, PACK, POOL, SET, SKILL_DATA, WS } from './other.fixture';

function sup(
  name: string,
  requires: string[],
  stats: object[],
  flags: string[] = [],
  excludes: string[] = [],
) {
  return {
    effect: `S${name}`,
    name,
    family: name,
    requires,
    excludes,
    adds: [],
    stats,
    flags,
  } as unknown as SupportEntry;
}
const gem = (name: string, effect: string, support: boolean) => ({
  id: `G/${effect}`,
  name,
  effect,
  support,
  gemType: '',
  tags: [],
  tier: 1,
  req: [0, 0, 0],
  maxLevel: 20,
  weapons: [],
});
const ST = [
  { stat: 'total_attack_time_+_ms', values: 650 },
  { stat: 'skill_added_attack_time_by_distance_ms', values: 500 },
];
const LEAP = {
  effect: 'LeapSlamPlayer',
  name: 'Leap Slam',
  types: ['Attack', 'Area', 'Melee', 'Slam', 'Jumping'],
  castTime: 1.4,
  levels: {},
  sets: [{ label: 'Leap Slam', flags: ['attack', 'area', 'melee'], stats: ST, levels: {} }],
} as unknown as ActiveEntry;
const LEAP_DATA = {
  name: 'Leap Slam',
  part: 'Leap Slam',
  weapons: ['One Hand Mace', 'Two Hand Mace'],
  mult: [1.1, 1.21, 1.34, 1.47, 1.6, 1.73, 1.87, 2, 2.12],
  speed: 0,
  cooldown: 0,
  uses: 1,
};
const DATA = { schema: 1, source: 's', commit: null, skills: [LEAP_DATA] } as unknown as SkillData;
const STUN = sup(
  'Stun II',
  ['Attack', 'Damage'],
  [{ stat: 'support_overpower_hit_damage_stun_multiplier_+%_final', values: 70 }],
);
const CRATER = sup(
  'Crater',
  ['Melee', 'Jumping', 'AND'],
  [{ stat: 'support_fissure_on_landing_create_X_fissures_on_impact', values: 3 }],
);
const AFTER = sup('Aftershock II', ['Slam'], [{ stat: 'slam_aftershock_chance_%', values: 35 }]);
const MELEE = sup(
  'Melee Physical Damage',
  ['Melee'],
  [{ stat: 'support_melee_physical_damage_+%_final', values: 35 }],
);
const SPELL = sup('Spell Only', ['Spell'], [{ stat: 'support_multiple_damage_+%_final', values: 20 }]);
const LIST = [STUN, CRATER, AFTER, MELEE, SPELL];
const base = SET.gems!;
const SET2 = {
  ...SET,
  gems: {
    ...base,
    gems: [
      ...base.gems,
      gem('Leap Slam', 'LeapSlamPlayer', false),
      ...LIST.map((s) => gem(s.name, s.effect, true)),
    ],
    supports: LIST,
  },
  skills: { ...SET.skills!, skills: [...SET.skills!.skills, LEAP] },
} as unknown as GemSet;
const NAMES = [
  'Stun II',
  'Crater',
  'Aftershock II',
  'Melee Physical Damage',
  'Spell Only',
  'Concussive Runes',
];
const OFF = {
  ...OFFENCE,
  groups: [
    {
      ...OFFENCE.groups[0],
      name: 'Leap Slam',
      level: 9,
      gemId: 'G/LeapSlamPlayer',
      supports: NAMES,
      supportLevels: NAMES.map(() => 1),
    },
    ...OFFENCE.groups.slice(1),
  ],
} as unknown as Offence;
const use = mainSkillUse(OFF, SET2);
const PICK = { enemy: 'boss', ticks: [] };
const b = makeBasis({
  o: OFF,
  set: SET2,
  pool: POOL,
  pick: PICK,
  level: 80,
  armourK: 10,
  weapon: WS?.damage,
});
const A = { skills: DATA, ws: WS, cls: 'One Hand Mace' };
const view = attackView(use, b, A, 'one')!;
const RATE = 1 / (1 / WS!.attackRate + 0.65);

describe('HIT1: the attack time a skill adds', () => {
  it('reads total_attack_time_+_ms from the gem data, 0 when none', () => {
    expect(addedAttackMs(LEAP, 'Leap Slam', 9)).toBe(650);
    expect(addedAttackMs(SET.skills!.skills[2], 'Impact', 10)).toBe(0);
    expect(addedAttackMs(undefined, 'x', 1)).toBe(0);
  });
  it('rate is 1 / (1 / weapon rate + added time), then speed, then cooldown', () => {
    const plain = skillHit(LEAP_DATA, 9, WS!);
    expect([plain.freeRate, plain.addedMs]).toEqual([WS!.attackRate, 0]);
    const h = skillHit(LEAP_DATA, 9, WS!, {}, 650);
    expect(h.freeRate).toBeCloseTo(RATE, 9);
    expect(h.freeRate).toBeCloseTo(0.8417, 3);
    expect(h.addedMs).toBe(650);
    const slow = skillHit({ ...LEAP_DATA, speed: -30 }, 9, WS!, {}, 650);
    expect(slow.freeRate).toBeCloseTo(1 / (1 / (WS!.attackRate * 0.7) + 0.65), 9);
    const held = skillHit({ ...LEAP_DATA, cooldown: 2 }, 9, WS!, {}, 650);
    expect([held.freeRate > held.rate, held.rate]).toEqual([true, 0.5]);
  });
  it('the damage card shows it: the tile, its reason and the maths line', () => {
    expect(view.result.usesPerSecond).toBeCloseTo(RATE, 9);
    const t = view.tiles.find((x) => x.label === 'Uses a second')!;
    expect([t.value, t.sub]).toEqual([
      '0.84',
      'weapon 1.86 a second, the skill adds 0.65 s to each attack, skill +0%',
    ]);
    expect(view.maths[1]).toBe('attacks a second: 1 / (1 / 1.86 + 0.65) = 0.842');
    expect(view.result.perSecond.one).toBeCloseTo(view.result.perUse.one * RATE, 6);
  });
  it('a skill with no added time keeps the weapon rate', () => {
    const o = OFFENCE as Offence;
    const hb = makeBasis({ o, set: SET, pool: POOL, pick: PICK, level: 80, weapon: WS?.damage });
    const hammer = attackView(
      mainSkillUse(o, SET),
      hb,
      { skills: SKILL_DATA, ws: WS, cls: 'One Hand Mace' },
      'one',
    )!;
    expect(hammer.tiles.find((x) => x.label === 'Uses a second')!.value).toBe('0.125');
    expect(hammer.maths.some((m) => m.startsWith('attacks a second'))).toBe(false);
  });
});

describe('HIT1: one row for each support on a weapon attack', () => {
  const rows = view.rows.slice(1, -1);
  it('lists the imported supports, the missing one last', () => {
    expect(use.status).toBe('attack');
    expect(rows.map((r) => r.gem)).toEqual(NAMES);
  });
  it('Stun II: no hit damage, the hit unchanged', () => {
    expect([rows[0].fx.map((f) => f.text), rows[0].hit, rows[0].off]).toEqual([
      ['no hit damage'],
      view.rows[0].hit,
      false,
    ]);
    expect(rows[0].sub).toBe('support, level 1 \u00b7 stun only');
  });
  it('Crater and Aftershock II: not worked out yet, dimmed', () => {
    expect(rows[1].fx.map((f) => f.text)).toEqual(['fissures on landing: not worked out yet']);
    expect(rows[2].fx.map((f) => f.text)).toEqual(['aftershock chance: not worked out yet']);
    expect([rows[1].hit, rows[1].off, rows[2].hit, rows[2].off]).toEqual(['\u2014', true, '\u2014', true]);
  });
  it('a covered support is counted, the hit after it rises', () => {
    expect(rows[3].fx.map((f) => f.text)).toEqual(['+35% more physical damage']);
    const before = Number(view.rows[0].hit.replace(/,/g, ''));
    const after = Number(rows[3].hit.replace(/,/g, ''));
    expect(after).toBeGreaterThan(before);
  });
  it('a misfit counts nothing; a missing support says so', () => {
    expect([rows[4].fx[0].text, rows[4].hit, rows[4].off]).toEqual([
      'does not fit this skill',
      '\u2014',
      true,
    ]);
    expect([rows[5].fx[0].text, rows[5].sub, rows[5].off]).toEqual([
      'not in the gem data yet',
      'support',
      true,
    ]);
  });
  it('the open supports are named, and the Path of Building check waits for them', () => {
    expect(view.open).toEqual(['Crater', 'Aftershock II', 'Concussive Runes']);
    expect(view.notCounted).toContain(
      'supports not worked out yet (Crater, Aftershock II and Concussive Runes)',
    );
    expect(attackMissing(view.open)[0]).toBe(
      'supports on weapon attacks (Crater, Aftershock II, Concussive Runes)',
    );
    expect(view.sub).toContain('Each support gem has its own row.');
  });
  it('the average hit includes the counted supports', () => {
    const none = attackView(
      mainSkillUse(
        {
          ...OFF,
          groups: [{ ...OFF.groups[0], supports: [], supportLevels: [] }, ...OFF.groups.slice(1)],
        } as Offence,
        SET2,
      ),
      b,
      A,
      'one',
    )!;
    expect(none.rows).toHaveLength(2);
    expect(Number(view.before.replace(/,/g, '')) / Number(none.before.replace(/,/g, ''))).toBeCloseTo(
      1.35,
      2,
    );
  });
});

describe('HIT1: the stun support and the drawing', () => {
  it('the gem rules read the stun stat as no hit damage', () => {
    const r = classifyStat(SET.rules, 'support_overpower_hit_damage_stun_multiplier_+%_final');
    expect([r?.id, r?.effect, r?.note]).toEqual(['ignore.stun', 'ignore', 'stun only']);
  });
  it('the damage card is drawn with the rows and the 0.84 a second', () => {
    const h = renderToStaticMarkup(
      createElement(OtherPanel, {
        offence: OFF,
        set: SET2,
        pool: POOL,
        ws: WS,
        cls: 'One Hand Mace',
        skills: DATA,
        level: 80,
        pack: PACK,
      }),
    );
    for (const t of [
      'Leap Slam worked out here',
      'no hit damage',
      'fissures on landing: not worked out yet',
      'not in the gem data yet',
      '0.84',
      'Check against Path of Building',
    ]) {
      expect(h).toContain(t);
    }
    expect(h).toContain('supports on weapon attacks (Crater, Aftershock II, Concussive Runes)');
  });
  it('the weapon card says why it shows its weapon set', () => {
    const sub = (o: Offence) => buildOffenceView({ offence: o }, BASES, INDEX, PACK).weapon.sub;
    const set = (set1: boolean, set2: boolean) => {
      return { ...OFF, groups: [{ ...OFF.groups[0], set1, set2 }, ...OFF.groups.slice(1)] } as Offence;
    };
    expect(sub(set(false, true))).toBe(
      'Flanged Mace (weapon set 2, the set Leap Slam is only switched on in), quality 20%',
    );
    expect(sub(set(true, true))).toBe(
      'Flanged Mace (weapon set 2, the set Path of Building has active; Leap Slam is switched on in both sets), quality 20%',
    );
    expect(sub({ ...set(false, false), pobMain: 1 } as Offence)).toBe(
      'Flanged Mace (weapon set 2, the set Leap Slam uses), quality 20%',
    );
  });
});
