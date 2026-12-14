// Builds a DefenceProfile from the numbers Path of Building 2 calculated (Character.defence, see DEFENCE_STATS).
import { rule } from './pack';
import { armourReduction } from './pipeline';
import { recoveryFromPob } from './recovery';
import { RES_TYPES } from './types';
import type { DefenceProfile, HitSource, MechanicsPack, ResType } from './types';

const NAME: Record<ResType, string> = { fire: 'Fire', cold: 'Cold', lightning: 'Lightning', chaos: 'Chaos' };

export function profileFromPob(defence: Record<string, number>, pack: MechanicsPack, config: Record<string, boolean | number> = {}): DefenceProfile {
  const assumptions: string[] = [];
  const origin: Record<string, string> = {};
  const missing: string[] = [];
  const stat = (key: string, field: string): number => {
    const v = defence[key];
    if (!Number.isFinite(v)) {
      missing.push(key);
      return 0;
    }
    origin[field] = `PoB stat ${key}`;
    return v;
  };
  const capDefault = rule(pack, 'res.cap_default').params.maxPct;
  if (typeof capDefault !== 'number') throw new Error('Pack parameter res.cap_default maxPct is missing.');
  const resist = {} as DefenceProfile['resist'];
  for (const t of RES_TYPES) {
    const shown = stat(`${NAME[t]}Resist`, `resist.${t}`);
    const over = Number.isFinite(defence[`${NAME[t]}ResistOverCap`]) ? defence[`${NAME[t]}ResistOverCap`] : 0;
    // Over the cap means the shown value is the maximum. Otherwise PoB does not say, so the default cap is assumed.
    resist[t] = over > 0 ? { total: shown + over, max: shown, maxAssumed: false } : { total: shown, max: Math.max(capDefault, shown), maxAssumed: true };
  }
  const profile: DefenceProfile = {
    life: stat('Life', 'life'), energyShield: stat('EnergyShield', 'energyShield'), mana: stat('Mana', 'mana'), ward: stat('Ward', 'ward'),
    armour: stat('Armour', 'armour'), evasion: stat('Evasion', 'evasion'), deflectionRating: stat('DeflectionRating', 'deflectionRating'),
    blockPct: stat('EffectiveBlockChance', 'blockPct'), evadePct: stat('EvadeChance', 'evadePct'), deflectPct: stat('DeflectChance', 'deflectPct'), resist, pdr: 0, armourAppliesTo: {}, shift: [], damageTakenInc: 0, damageTakenMore: [], recovery: recoveryFromPob(defence, origin),
    provenance: 'pob', origin, assumptions,
  };
  // H5: evade by hit type and spell block, only when the export has them (older exports do not, and nothing is assumed then).
  const BY: [HitSource, string][] = [['melee', 'MeleeEvadeChance'], ['projectile', 'ProjectileEvadeChance'], ['spell', 'SpellEvadeChance'], ['spellProjectile', 'SpellProjectileEvadeChance']];
  for (const [s, key] of BY) {
    if (!Number.isFinite(defence[key])) continue;
    (profile.evadeBy ??= {})[s] = defence[key];
    origin['evadeBy.' + s] = 'PoB stat ' + key;
  }
  if (Number.isFinite(defence.EffectiveSpellBlockChance)) {
    profile.spellBlockPct = defence.EffectiveSpellBlockChance;
    origin.spellBlockPct = 'PoB stat EffectiveSpellBlockChance';
  }
  // PoB shows one total (Armour plus extra PDR) against its own enemy hit. Extra PDR = that total minus Armour alone, never below 0.
  const enemyHit = config.enemyPhysicalDamage;
  const pobPdr = defence.PhysicalDamageReduction;
  if (typeof enemyHit === 'number' && enemyHit > 0 && Number.isFinite(pobPdr)) {
    profile.pdr = Math.max(0, pobPdr - armourReduction(profile.armour, enemyHit, pack) * 100);
    origin.pdr = "derived from Path of Building's total";
    assumptions.push(`Extra physical damage reduction ${profile.pdr.toFixed(2)}% derived from Path of Building's total (${pobPdr}% minus Armour alone against its ${enemyHit} enemy hit)`);
  } else assumptions.push('Extra physical damage reduction is not in the PoB export, so it counts as 0 (PoB folds it into PhysicalDamageReduction)');
  if (missing.length) assumptions.push(`Not in the PoB export, counted as 0: ${missing.join(', ')}`);
  return profile;
}
