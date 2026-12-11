import { describe, expect, it } from 'vitest';
import raw from '../../../data/mechanics/poe2-1.0.0.json?raw';
import { checkPack, loadPack, rule } from './pack';

const pack = loadPack(JSON.parse(raw));
const p = (id: string) => rule(pack, id).params;

// Every row of DEFENSE-SYSTEM.md sections 2 and 2.1, under patch-free ids, plus the known research gaps.
const IDS = 'armour.hit_dr armour.min_damage armour.not_dot armour.applies_to_other_types pdr.additive pdr.cap pdr.applies_to_dot pdr.overwhelm armour.break_player armour.break_enemy armour.fully_broken corrupted_blood charm.slots res.cap_default res.floor res.chaos_no_penalty res.exposure res.penetration shift.taken_as order.stages dmgtaken.order evade.formula hit.player_vs_monster evasion.base_player deflect.amount deflect.chance block.cap block.prevents_all es.chaos_double es.bypass es.recharge ward.runic bleed.rate bleed.duration bleed.moving_player impale.limit withered critweakness freeze_pin.consume crit.monster_bonus_less crit.base_bonus poison.duration poison.stack_limit ignite.duration thresh.player_ailment shock.chance chill.magnitude freeze.buildup heavystun.player poison.rate ignite.rate monster.accuracy_table mods.gear recovery.life_regen recoup.default weapon.local_physical weapon.quality weapon.added_damage weapon.attack_speed weapon.crit weapon.tooltip_dps electrocute.player res.exposure_order suppression poison.necrotic';

describe('mechanics pack poe2-1.0.0', () => {
  it('passes the pack check and covers every rule of the design', () => {
    expect(checkPack(JSON.parse(raw))).toEqual([]);
    expect([pack.id, pack.patch]).toEqual(['poe2-1.0.0', '1.0.0']);
    expect(pack.rules.map((r) => r.id).sort()).toEqual(IDS.split(' ').sort());
  });
  it('stores the 1.0 values itself and keeps the older PoB2 value beside each override', () => {
    expect([p('bleed.rate').pctPerSec, p('bleed.rate').basis, rule(pack, 'bleed.rate').pob?.value]).toEqual([30, 'pre-mitigation', 15]);
    expect([p('bleed.duration').monsterSec, p('bleed.duration').playerSec]).toEqual([8, 5]);
    expect([p('bleed.moving_player').movingMultiplierOnPlayer, p('bleed.moving_player').aggravatedMultiplier]).toEqual([1, 2]);
    expect([p('poison.duration').sec, p('ignite.duration').sec, p('res.exposure').pct]).toEqual([4, 5, -30]);
    expect([p('armour.break_enemy').sec, p('armour.fully_broken').physTakenIncPct, p('impale.limit').stacks]).toEqual([15, 25, 20]);
    expect([p('withered').dotTakenIncPctPerStack, p('withered').stacks, p('critweakness').stacks]).toEqual([5, 10, 10]);
    const overrides = pack.rules.filter((r) => r.pob).map((r) => r.id).sort();
    expect(overrides).toEqual(['armour.break_enemy', 'armour.fully_broken', 'bleed.duration', 'bleed.moving_player', 'bleed.rate', 'critweakness', 'ignite.duration', 'impale.limit', 'poison.duration', 'res.exposure', 'withered']);
    for (const id of overrides) expect(rule(pack, id).confidence).toBe('confirmed');
  });
  it('uses one Deflect formula and the current hit-chance and Armour rules', () => {
    expect(pack.rules.filter((r) => r.id.startsWith('deflect.chance'))).toHaveLength(1);
    expect(p('deflect.chance')).toEqual({ scale: 150, defFactor: 0.12, maxPct: 95 });
    expect([p('evade.formula').evaFactor, p('evade.formula').accFactor, rule(pack, 'evade.formula').confidence]).toEqual([0.95, 4, 'confirmed']);
    expect([p('armour.hit_dr').k, rule(pack, 'armour.hit_dr').confidence]).toEqual([10, 'community-tested']);
    expect(rule(pack, 'deflect.chance').vectors?.[0].out).toBe(33.16);
    expect(rule(pack, 'evade.formula').vectors?.[0].out).toBe(43.18);
  });
  it('marks the research gaps unverified instead of guessing', () => {
    for (const id of ['electrocute.player', 'res.exposure_order', 'suppression', 'res.floor']) expect(rule(pack, id).confidence).toBe('unverified');
  });
});
