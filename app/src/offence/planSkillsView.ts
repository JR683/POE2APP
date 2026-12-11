// BPICONS1a: numbers and support words for each Build Planner skill (look C with stats). Numbers come from the existing engine
// (weapon.ts, skillMaths.ts), so only weapon attacks get them.
import type { MechanicsPack } from '../defence/types';
import type { GameIndex, ItemBase } from '../gameDataLib';
import type { PlanSkill } from '../buildFileLib';
import { classifyStat } from '../gemRulesLib';
import type { SkillData } from '../skillDataLib';
import { weaponBaseOf } from './bases';
import type { GemSet } from './gemLoader';
import { addedAttackMs, skillHit } from './skillMaths';
import { pickPool } from './modPool';
import { speedMod } from './treeGear';
import { valueAt } from './supportMaths';
import type { Offence, OffenceSkill } from './skills';
import { fmt } from './view';
import { WEAPON_DMG, weaponStats } from './weapon';
import { findSkill } from './curses';
import { makeBasis } from './enemyPick';
import type { EnemyPick } from './enemyPick';
import type { ModPool } from './modPool';
import { criesOn, kindStats, list } from './otherView';
import type { TreeData } from '../treeDataLib';
import type { ModTable } from '../modLinesLib';

export interface PlanGame { bases: ItemBase[]; index: GameIndex | null; skills: SkillData | null; gems: GemSet | null; pack: MechanicsPack | null; tree?: TreeData | null; mods?: ModTable | null }
// DX4: the mod pool, the picked enemy and the level, for cries, heralds and curses.
export interface PlanExtra { pool: ModPool; pick: EnemyPick; level?: number }
export type SupMark = 'counted' | 'partly' | 'not' | 'nodmg' | 'nodata';
export const MARK_TEXT: Record<SupMark, string> = { counted: 'counted on the Offence tab', partly: 'partly counted', not: 'not in the damage number yet', nodmg: 'no damage effect', nodata: 'no data for this support' };
export interface SupLine { name: string; text: string; mark: SupMark }
export interface StatRow { label: string; value: string; sub: string }
export interface PlanSkillView { stats: { summary: string; rows: StatRow[]; basis: string } | null; why: string; supports: SupLine[]; group?: string }

const DASH = String.fromCharCode(8211);

// IMPORTFIX1: the active gems that share one socket group with this skill (Blasphemy and its curse) say so. Empty for a skill alone in its group.
const hasExtra = (g: OffenceSkill, s: PlanSkill): boolean => !!g.extras?.some((e) => e.gemId === s.id);
function groupNote(s: PlanSkill, o: Offence | undefined): string {
  const g = o?.groups.find((x) => x.gemId === s.id || hasExtra(x, s));
  const names = g ? [g.name, ...(g.extras ?? []).map((e) => e.name)] : [];
  const others = names.filter((n) => n !== s.name);
  if (!g || !others.length || !names.includes(s.name)) return '';
  return `Same socket group as ${others.join(', ')}.${g.name === s.name ? '' : " It shares the group's supports."}`;
}
const num = (n: number): string => String(Number(Math.abs(n).toFixed(2)));
const signed = (v: number): string => (v < 0 ? '-' : '+') + num(v);
// Wording table: {s} signed value, {m} N% more or less, {v} bare value. A stat not in it keeps the game's id.
export const WORDS: Record<string, string> = {
  'base_skill_area_of_effect_+%': '{s}% area of effect', 'attack_speed_+%': '{s}% attack speed', 'base_cast_speed_+%': '{s}% cast speed',
  'slam_aftershock_chance_%': '{v}% chance for a slam to cause an aftershock', 'support_overpower_damage_+%_final': '{m} damage',
  'support_overpower_hit_damage_stun_multiplier_+%_final': '{m} stun buildup from hits', 'support_hypothermia_hit_damage_freeze_multiplier_+%_final': '{m} freeze buildup from hits',
  'chance_to_trigger_fiery_death_on_ignited_enemy_death_%': '{v}% chance to trigger on ignited enemy death',
  gain_x_rage_on_melee_hit: 'gain {v} Rage on melee hit', 'support_rage_attack_speed_+%_while_not_at_maximum_rage': '{s}% attack speed below maximum Rage',
  'support_inspiration_cost_+%_final': '{m} skill cost', 'support_brutality_physical_damage_+%_final': '{m} physical damage',
  'support_cooldown_reduction_cooldown_recovery_+%': '{s}% cooldown recovery rate', support_fissure_on_landing_create_X_fissures_on_impact: 'creates {v} fissures on landing',
  'base_reduce_enemy_cold_resistance_%': '{v}% cold penetration', 'non_skill_base_all_damage_%_to_gain_as_cold': 'gain {v}% of damage as cold',
  'support_fire_and_lightning_damage_+%_final': '{m} fire and lightning damage', 'support_more_duration_skill_effect_duration_+%_final': '{m} skill effect duration',
  'global_chance_to_blind_on_hit_%': '{v}% chance to blind on hit', 'blind_effect_+%': '{s}% blind effect', 'support_heft_maximum_physical_damage_+%_final': '{m} maximum physical damage',
  'support_executioner_damage_vs_enemies_on_low_life_+%_final': '{m} damage to low life enemies', 'support_increased_armour_break_armour_break_amount_+%_final': '{m} armour break',
  deal_no_elemental_damage: 'deals no elemental damage', base_deal_no_chaos_damage: 'deals no chaos damage',
};
export function statWords(stat: string, v: number): string {
  const w = WORDS[stat];
  if (!w) return `${stat.split('_').join(' ')}: ${v < 0 ? '-' : ''}${num(v)}`;
  return w.split('{s}').join(signed(v)).split('{m}').join(`${num(v)}% ${v < 0 ? 'less' : 'more'}`).split('{v}').join(num(v));
}
// One support: what it does, and whether the rules know its stats (as check-gems counts).
export function supportLine(name: string, level: number, gems: GemSet | null): SupLine {
  const s = gems?.gems?.supports.find((x) => x.name === name);
  if (!s) return { name, text: 'Not in the saved gem data.', mark: 'nodata' };
  const said = s.stats.map((x) => ({ stat: x.stat, v: valueAt(x.values, level) })).filter((x) => x.v !== 0).map((x) => statWords(x.stat, x.v));
  const text = [...said, ...s.flags.map((f) => statWords(f, 0))].join('; ') || 'No stats in the gem data.';
  let counted = 0;
  let unknown = 0;
  for (const n of new Set([...s.stats.map((x) => x.stat), ...s.flags])) {
    const r = classifyStat(gems?.rules ?? [], n);
    if (!r) unknown++;
    else if (r.effect !== 'ignore') counted++;
  }
  return { name, text, mark: counted > 0 ? (unknown > 0 ? 'partly' : 'counted') : unknown > 0 || !said.length ? 'not' : 'nodmg' };
}

export function planSkillsView(skills: PlanSkill[], o: Offence | undefined, game: PlanGame | null, extra?: PlanExtra): Map<string, PlanSkillView> {
  const out = new Map<string, PlanSkillView>();
  const w = o?.weapon ?? null;
  const base = w && game ? weaponBaseOf(game.bases, w.base) : null;
  const ws = w && base && game?.pack && game.index?.counts.weapons ? weaponStats(w, base, game.pack) : null;
  const cls = w && game ? game.bases.find((b) => b.name === w.base)?.itemClass ?? null : null;
  const set = game?.gems;
  const pool = extra?.pool;
  const pick = extra?.pick;
  const pb = o && set && pool && pick ? makeBasis({ o, set, pool, pick, level: extra?.level, weapon: ws?.damage }) : null;
  for (const s of skills) {
    const g = o?.groups.find((x) => x.gemId === s.id) ?? o?.groups.find((x) => x.name === s.name) ?? o?.groups.find((x) => hasExtra(x, s));
    const supports = s.supports.map((x) => supportLine(x.name, (g ? g.supportLevels?.[g.supports.indexOf(x.name)] : undefined) ?? 1, game?.gems ?? null));
    const kind = pb ? kindStats(pb, s.name, s.level) : null;
    if (kind) {
      out.set(s.id, { stats: kind, why: '', supports });
      continue;
    }
    const entry = game?.skills?.skills.find((x) => x.name === s.name);
    let why = '';
    if (!o) why = 'Import your character to see its numbers.';
    else if (!game) why = 'Loading the game data.';
    else if (!entry) why = 'Damage not worked out for this kind of skill yet.';
    else if (!w || !ws || !cls) why = 'Your weapon numbers could not be worked out.';
    else if (!entry.weapons.includes(cls)) why = `This skill does not use your weapon (${w.base}).`;
    else if (s.level < 1) why = 'No gem level in the plan.';
    if (why || !entry || !ws || !w) { out.set(s.id, { stats: null, why, supports }); continue; }
    const ownSk = pb && game?.gems ? findSkill(game.gems, s.id, s.name)?.sk : undefined;
    const sp = pool && ownSk ? pickPool(pool.lines, ownSk.types, 'attack', []).speedInc : 0; // HIT3: the tree and gear speed lines
    const h = skillHit(entry, s.level, ws, {}, addedAttackMs(ownSk, entry.part, s.level), speedMod(sp, 1));
    const gemTypes = pb && game?.gems ? findSkill(game.gems, s.id, s.name)?.sk.types ?? [] : [];
    const cries = pb && gemTypes.length ? criesOn(pb, gemTypes, h.rate) : null;
    const types = WEAPON_DMG.filter((t) => h.ranges[t]);
    const sum = (k: 'min' | 'max'): number => types.reduce((a, t) => a + h.ranges[t]![k], 0);
    const held = h.cooldown > 0 && h.rate < h.freeRate;
    const rows: StatRow[] = [
      ...types.map((t) => ({ label: `${t.charAt(0).toUpperCase()}${t.slice(1)} hit`, value: `${fmt(h.ranges[t]!.min)}${DASH}${fmt(h.ranges[t]!.max)}`, sub: '' })),
      { label: 'Average hit', value: fmt(h.avgHit, 1), sub: '' },
      { label: 'Attack speed', value: `${fmt(h.freeRate, 2)} a second`, sub: `weapon ${fmt(ws.attackRate, 2)}, skill ${signed(h.speedMult)}%${sp ? `, tree and gear ${signed(sp)}%` : ''}` },
      { label: 'Critical hit chance', value: `${fmt(ws.critChance, 2)}%`, sub: 'from the weapon' },
      ...(h.cooldown > 0 ? [{ label: 'Cooldown', value: `${num(h.cooldown)} s`, sub: held ? `at most ${fmt(h.rate, 3)} uses a second` : '' }] : []),
      { label: 'Damage a second (DPS)', value: fmt(h.dps, 1), sub: held ? 'held back by the cooldown' : '' },
    ];
    const basis = `Worked out here from ${w.name} and the skill's damage at gem level ${s.level} (${fmt(h.mult * 100)}% of weapon damage). Not yet counted: supports, passive tree and gear damage (their attack speed is counted), enemy. Unverified.`;
    out.set(s.id, { stats: { summary: `Hit ${fmt(sum('min'))}${DASH}${fmt(sum('max'))}, DPS ${fmt(h.dps, 1)}`, rows, basis }, why: '', supports });
    const more = cries?.names.length ? out.get(s.id)?.stats : null;
    if (cries && more) {
      const withIt = h.dps * (1 + cries.pct / 100);
      more.summary += ` \u2192 ${fmt(withIt, 1)} with ${list(cries.names)}`;
      const label = `Damage a second with ${list(cries.names)}`;
      more.rows.push({ label, value: fmt(withIt, 1), sub: `${fmt(cries.pct, 1)}% more on average` });
    }
  }
  for (const s of skills) {
    const v = out.get(s.id);
    const group = groupNote(s, o);
    if (v && group) out.set(s.id, { ...v, group });
  }
  return out;
}
