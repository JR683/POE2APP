// O7b: what the "Where the damage comes from" card shows (approved: O7-B's split bar on top, then O7-A's sources table), as plain data.
// SourcesCard.tsx draws it. Gems alone come from mainSkillUse; the tree and gear lines come from the mod pool (modPool.ts).
import { CONF_LABEL } from '../defenceUi';
import type { GemSet } from './gemLoader';
import { lineUsed, pickAdded, pickPool } from './modPool';
import type { Added } from './modPool';
import type { ModPool, PoolLine, PoolSource } from './modPool';
import type { SkillData } from '../skillDataLib';
import { atkPick, atkRun } from './treeGear';
import type { MainUse } from './skillMaths';
import type { WeaponStats } from './weapon';
import { HIT_TYPES } from './supportMaths';
import type { HitType } from './supportMaths';
import { evaluate } from './useModel';
import type { Assumptions } from './useModel';
import { fmt } from './view';

export interface SourceRow { source: string; sub: string; inc: string; more: string; speed: string }
export interface BarPart { tone: PoolSource; label: string; width: number }
export interface CondRow { line: string; from: string; on: boolean }
export interface SourcesView {
  show: boolean; chip: string; sub: string; bar: BarPart[]; rows: SourceRow[]; total: SourceRow; conditions: CondRow[];
  unknown: string[]; later: string; hit: [string, string, string]; notes: string[];
}

const DASH = '\u2014';
const DOT = ' \u00b7 ';
const tidy = (v: number): string => String(Number(v.toFixed(1)));
const pct = (v: number): string => (v < 0 ? '\u2212' : '+') + tidy(Math.abs(v)) + '%';
const n1 = (v: number): string => fmt(v, v >= 1000 ? 0 : 1);
const uniq = (list: string[]): string[] => [...new Set(list)];

// Share of the hit by damage type, so a cold-only line counts fully on a cold skill and not at all on a fire one.
function weightsOf(use: MainUse): Record<HitType, number> {
  const w: Record<HitType, number> = { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0 };
  const by = use.result ? use.result.hitByType : {};
  const total = HIT_TYPES.reduce((t, k) => t + (by[k] ?? 0), 0);
  if (total > 0) for (const k of HIT_TYPES) w[k] = (by[k] ?? 0) / total;
  else for (const k of HIT_TYPES) w[k] = use.skill?.types.includes(k[0].toUpperCase() + k.slice(1)) ? 1 : 0;
  if (!HIT_TYPES.some((k) => w[k] > 0)) w.physical = 1;
  return w;
}
interface Sums { inc: number; more: number; speed: number }
function sumLines(lines: PoolLine[], w: Record<HitType, number>): Sums {
  const s: Sums = { inc: 0, more: 1, speed: 0 };
  for (const l of lines) {
    const m = l.mod;
    if (!m) continue;
    const share = m.types.reduce((t, k) => t + w[k], 0);
    if (m.kind === 'inc') s.inc += m.value * share;
    else if (m.kind === 'more') s.more *= 1 + (m.value * share) / 100;
    else if (m.kind === 'speed') s.speed += m.value;
  }
  return s;
}
const cells = (s: Sums, speedWord: string): Pick<SourceRow, 'inc' | 'more' | 'speed'> => ({
  inc: s.inc ? `${pct(s.inc)} increased damage` : DASH,
  more: s.more !== 1 ? `\u00d7${String(Number(s.more.toFixed(3)))}` : DASH,
  speed: s.speed ? `${pct(s.speed)} ${speedWord} speed` : DASH,
});

const addedText = (x: Added): string => Object.entries(x).map(([t, r]) => `+${tidy(r.min)}\u2013${tidy(r.max)} ${t}`).join(', ');
type Cells = Pick<SourceRow, 'inc' | 'more' | 'speed'>;
function withAdded(c: Cells, x: Added): Cells {
  return Object.keys(x).length ? { ...c, speed: [c.speed === DASH ? '' : c.speed, addedText(x) + ' added to attacks'].filter(Boolean).join(DOT) } : c;
}
export interface AttackBasis { ws: WeaponStats; skills: SkillData }

export function buildSourcesView(use: MainUse, set: GemSet | null | undefined, pool: ModPool, ticked: string[], a: Assumptions, atk?: AttackBasis): SourcesView {
  const none: SourcesView = { show: false, chip: '', sub: '', bar: [], rows: [], total: { source: '', sub: '', inc: '', more: '', speed: '' }, conditions: [], unknown: [], later: '', hit: ['', '', ''], notes: [] };
  const skill = use.skill;
  if (!skill || (use.status !== 'ok' && use.status !== 'attack')) return none;
  const kind = use.status === 'attack' ? 'attack' : 'spell';
  const speedWord = kind === 'spell' ? 'cast' : 'attack';
  const w = weightsOf(use);
  const used = pool.lines.filter((l) => lineUsed(l, skill.types, kind, ticked));
  const tree = sumLines(used.filter((l) => l.source === 'tree'), w);
  const gear = sumLines(used.filter((l) => l.source === 'gear'), w);
    const addedTree = pickAdded(pool.lines.filter((l) => l.source === 'tree'), skill.types, kind, ticked);
    const addedGear = pickAdded(pool.lines.filter((l) => l.source === 'gear'), skill.types, kind, ticked);
  const sup: Sums = { inc: 0, more: 1, speed: 0 };
  for (const f of use.result ? use.result.factors : []) {
    const r = set?.rules.find((x) => x.id === f.ruleId);
    if (r?.effect === 'inc') sup.inc += f.value;
    else if (r?.effect === 'more') sup.more *= 1 + f.value / 100;
    else if (r?.effect === 'speedInc') sup.speed += f.value;
  }
  const cond = pool.lines.filter((l) => l.status === 'condition' && !!l.mod && lineUsed({ ...l, status: 'counted' }, skill.types, kind, []));
  const count = (s: PoolSource, st: string): number => pool.lines.filter((l) => l.source === s && l.status === st).length;
  const rows: SourceRow[] = [
    { source: 'Skill gem', sub: `${skill.name} level ${use.level}`, inc: DASH, more: DASH, speed: use.result ? `${n1(use.result.baseHit)} base` : 'weapon hit, see the weapon card' },
    { source: 'Supports', sub: use.supports.map((x) => x.support.name).join(', ') || 'none', ...cells(sup, speedWord) },
    { source: 'Passive tree', sub: pool.noTree ? 'not in this import' : `${pool.nodes} nodes${DOT}${count('tree', 'counted')} lines counted${DOT}${cond.filter((l) => l.source === 'tree').length} need a condition`, ...withAdded(cells(tree, speedWord), addedTree) },
    { source: 'Gear', sub: pool.noGear ? 'not in this import' : `${pool.items} items${DOT}${count('gear', 'counted')} lines counted${DOT}${cond.filter((l) => l.source === 'gear').length} need a condition`, ...withAdded(cells(gear, speedWord), addedGear) },
  ];
  const all: Sums = { inc: sup.inc + tree.inc + gear.inc, more: sup.more * tree.more * gear.more, speed: sup.speed + tree.speed + gear.speed };
  const parts = ([['tree', 'Passive tree', tree.inc], ['gear', 'Gear', gear.inc]] as const).filter((p) => p[2] > 0);
  const sum = parts.reduce((t, p) => t + p[2], 0);
  const notes: string[] = [];
  if (!pool.table) notes.push('The line templates (gems/mod-lines.json) could not be loaded, so tree and gear lines are not read.');
  if (pool.noTree) notes.push('This character was imported before the passive tree was kept: import it again on the Stats & import tab to count the tree.');
  if (pool.noGear) notes.push('This character was imported before gear lines were kept (0.21.22): import it again on the Stats & import tab to count gear.');
  if (pool.missing) notes.push(`${pool.missing} allocated passives are not in the app's tree (patch ${pool.patch ?? 'unknown'}): re-save the build on the current tree in Path of Building 2.`);
  const aside = (why: string): number => pool.lines.filter((l) => l.why === why).length;
    const nd = aside('not about damage');
    const df = aside('belongs to Defence');
    if (nd) notes.push(`${nd} line${nd === 1 ? '' : 's'} not about damage (leech and the like), read and set aside.`);
    if (df) notes.push(`${df} defence line${df === 1 ? '' : 's'} belong${df === 1 ? 's' : ''} to the Defence tab.`);
    const later = new Map<string, number>();
  for (const l of pool.lines) if (l.status === 'later') later.set(l.why ?? '', (later.get(l.why ?? '') ?? 0) + 1);
  let hit: SourcesView['hit'] = ['For weapon attacks the hit with tree and gear is not worked out yet; the table shows what applies to this skill.', '', ''];
  const entry = atk ? atk.skills.skills.find((s) => s.name === skill.name) : undefined;
    if (kind === 'attack' && atk && entry) {
      const rules = set?.rules ?? [];
    const c = { lines: pool.lines, ticked, rules };
    const now = atkRun(use, atkPick(use, entry, atk.ws, c), rules, a); // HIT2
    const was = atkRun(use, atkPick(use, entry, atk.ws, c, false), rules, a);
  
      hit = ['Hit with passive tree and gear: ', n1(now.perHit), ` average (was ${n1(was.perHit)} with the weapon, skill and supports alone); ${fmt(now.usesPerSecond, 3)} a second gives ${n1(now.perSecond.one)} DPS (was ${n1(was.perSecond.one)}), before critical hits and the enemy.`];
    }
    if (use.result && set) {
    const r = evaluate({ skill, level: use.level, supports: use.supports, pool: pickPool(pool.lines, skill.types, kind, ticked) }, a, set.rules);
    hit = ['Hit with passive tree and gear: ', n1(r.perHit), ` average (was ${n1(use.result.perHit)} with gems only); one enemy ${n1(r.perSecond.one)} a second (was ${n1(use.result.perSecond.one)})${r.crit && !r.crit.never ? `, with ${fmt(r.crit.chance, 2)}% crits` : ''}.`]; // H2-2
  }
  return {
    show: true, chip: CONF_LABEL.unverified, sub: `Increased damage added up, by source (total ${pct(sum)})`,
    bar: parts.map((p) => ({ tone: p[0], label: `${p[1]} ${pct(p[2])}`, width: Math.round((p[2] / sum) * 1000) / 10 })),
    rows, total: { source: 'Total', sub: '', ...cells(all, speedWord) },
    conditions: uniq(cond.map((l) => l.line)).map((line) => ({ line, from: uniq(cond.filter((l) => l.line === line).map((l) => l.from)).join(', '), on: ticked.includes(line) })),
    unknown: uniq(pool.lines.filter((l) => l.status === 'unknown').map((l) => `${l.line} (${l.from})`)),
    later: [...later].map(([why, n]) => `${why} (${n} line${n === 1 ? '' : 's'})`).join(DOT), hit, notes,
  };
}
