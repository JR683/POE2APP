// P11a: Node Advisor, the maths and the ranking (no screen yet; P11b draws it on the Passive tree and writes the notes into .build files).
// For every unallocated main-tree notable or keystone within a few points of the character's tree it finds the shortest path
// (breadth-first over GGG's tree edges), reads the path's lines with the app's own line templates (buildModPool) and works out the
// main skill's damage a second with and without them, through the same evaluators the Offence tab uses (evaluate, atkPick, atkRun).
// Ascendancy nodes are left out (A1-A7 is not built yet). H6: with a defence scorer (advisorView.ts), the lines the Defence tab reads
// (Armour applies to, damage taken as, Recoup) are scored by the biggest change in a max hit; other defence lines are listed as not counted.
import { NOTE_MAX, cleanNote } from '../buildFileLib';
import { isDefenceModLine } from '../defence/mods';
import type { GemRule } from '../gemRulesLib';
import type { ModTable } from '../modLinesLib';
import { buildModPool, lineUsed, pickPool } from '../offence/modPool';
import type { PoolLine } from '../offence/modPool';
import type { MainUse } from '../offence/skillMaths';
import type { SkillKind } from '../offence/supportMaths';
import { atkPick, atkRun } from '../offence/treeGear';
import { evaluate } from '../offence/useModel';
import type { Assumptions } from '../offence/useModel';
import type { WeaponStats } from '../offence/weapon';
import type { SkillEntry } from '../skillDataLib';
import type { CharacterTree, TreeData, TreeKind, TreeNode } from '../treeDataLib';
import { kindName } from './treeLib';

export const ADVISOR_MAX_POINTS = 5;
export const ADVISOR_KINDS: TreeKind[] = ['n', 'k']; // notables and keystones; jewel sockets have no lines of their own to score

export interface TreePath { id: number; path: number[]; points: number } // path: the unallocated travel nodes, then the target
// Shortest paths from the allocated nodes and the class start. Never walks into an ascendancy node or a class start.
export function shortestPaths(tree: TreeData, ch: CharacterTree, maxPoints = ADVISOR_MAX_POINTS, kinds: TreeKind[] = ADVISOR_KINDS): TreePath[] {
  const byId = new Map(tree.nodes.map((n) => [n[0], n] as const));
  const walk = (n: TreeNode | undefined): n is TreeNode => !!n && !n[6] && n[3] !== 'A' && n[3] !== 'c';
  const next = new Map<number, number[]>();
  const link = (a: number, b: number): void => {
    const l = next.get(a);
    if (l) l.push(b);
    else next.set(a, [b]);
  };
  for (const e of tree.edges) {
    link(e[0], e[1]);
    link(e[1], e[0]);
  }
  for (const l of next.values()) l.sort((a, b) => a - b);
  const from = new Map<number, number>(); // node -> the node before it on its shortest path; -1 = allocated
  const start = tree.starts[String(ch.classId)];
  let ring: number[] = [];
  for (const id of [...ch.nodes, ...(start === undefined ? [] : [start])].sort((a, b) => a - b)) {
    const n = byId.get(id);
    if (n && !n[6] && !from.has(id)) {
      from.set(id, -1);
      ring.push(id);
    }
  }
  const pathTo = (id: number): number[] => {
    const p: number[] = [];
    for (let at = id; at !== -1; at = from.get(at) ?? -1) if (from.get(at) !== -1) p.push(at);
    return p.reverse();
  };
  const out: TreePath[] = [];
  for (let d = 1; d <= maxPoints && ring.length; d++) {
    const ahead: number[] = [];
    for (const id of ring) {
      for (const b of next.get(id) ?? []) {
        const n = byId.get(b);
        if (from.has(b) || !walk(n)) continue;
        from.set(b, id);
        ahead.push(b);
        if (kinds.includes(n[3])) out.push({ id: b, path: pathTo(b), points: d });
      }
    }
    ring = ahead;
  }
  return out;
}

// The damage a second of the main skill for a list of tree and gear lines, through the Offence tab's own evaluators.
export interface Scorer { kind: SkillKind; types: string[]; ticked: string[]; dps: (lines: PoolLine[]) => number }
// A spell or other non-attack skill: evaluate with the picked pool, as the sources card does.
export function spellScorer(use: MainUse, rules: GemRule[], a: Assumptions, ticked: string[] = []): Scorer | null {
  const skill = use.skill;
  if (use.status !== 'ok' || !skill || !use.result) return null;
  const run = (lines: PoolLine[]): number => evaluate({ skill, level: use.level, supports: use.supports, pool: pickPool(lines, skill.types, 'spell', ticked) }, a, rules).perSecond.one;
  return { kind: 'spell', types: skill.types, ticked, dps: run };
}
// A weapon attack: atkPick and atkRun, the same hit and speed maths as the attack card (flat added damage and attack speed included).
export function attackScorer(use: MainUse, entry: SkillEntry, ws: WeaponStats, rules: GemRule[], a: Assumptions, ticked: string[] = []): Scorer | null {
  if (use.status !== 'attack' || !use.skill) return null;
  const run = (lines: PoolLine[]): number => atkRun(use, atkPick(use, entry, ws, { lines, ticked, rules }), rules, a).perSecond.one;
  return { kind: 'attack', types: use.skill.types, ticked, dps: run };
}

export type AdvisorSort = 'perPoint' | 'gain' | 'defence';
// H6: the five max hits (by damage type) with a path's nodes added to the allocated tree, through the Defence tab's maths; null if none.
export type DefenceScorer = (path: number[]) => Record<string, number> | null;
export interface AdviceOpts { maxPoints?: number; kinds?: TreeKind[]; sort?: AdvisorSort; limit?: number; weaponClass?: string | null; defence?: DefenceScorer }
export interface Uncounted { line: string; from: string; why: string }
export interface Candidate {
  id: number; name: string; kind: TreeKind; path: number[]; points: number;
  dps: number; gain: number; perPoint: number; // gain: percent more damage a second than now; perPoint: gain / points
  counted: string[]; uncounted: Uncounted[]; reason: string; note: string;
  defGain?: number | null; defType?: string | null; defLines?: string[]; // H6: biggest max hit change in percent, its damage type, the lines read
}
export type AdviceStatus = 'ok' | 'no-tree' | 'no-table' | 'no-skill' | 'no-damage';
export interface Advice { status: AdviceStatus; base: number; candidates: Candidate[]; reached: number }

const pct = (v: number): string => (v < -0.05 ? '-' : '+') + Math.abs(v).toFixed(1) + '%';
const plural = (n: number, w: string): string => n + ' ' + w + (n === 1 ? '' : 's');

// Why a line on the path adds nothing to the number, so nothing is silently zero.
function whyNot(l: PoolLine, s: Scorer): string | null {
  if (lineUsed(l, s.types, s.kind, s.ticked)) return null;
  if (/Guard/i.test(l.line)) return 'Guard and Nightguard are not in the maths yet'; // H6
  if (l.status === 'condition') return 'needs a condition: ' + (l.condition ?? 'not ticked');
  if (l.status === 'counted') return 'does not reach this skill';
  if (l.status === 'later') return l.why ?? 'not in the maths yet';
  if (l.status === 'unknown') return 'not read by the line templates';
  if (l.why === 'belongs to Defence') return 'a defence line Path of Building works out, not scored here';
  return l.why ?? 'not a damage line';
}

export function adviseNodes(tree: TreeData | null, ch: CharacterTree | undefined, table: ModTable | null, lines: PoolLine[], scorer: Scorer | null, opts: AdviceOpts = {}): Advice {
  const none = (status: AdviceStatus, base = 0): Advice => ({ status, base, candidates: [], reached: 0 });
  if (!tree || !ch) return none('no-tree');
  if (!table) return none('no-table');
  if (!scorer) return none('no-skill');
  const base = scorer.dps(lines);
  if (!(base > 0)) return none('no-damage', base);
  const byId = new Map(tree.nodes.map((n) => [n[0], n] as const));
  const paths = shortestPaths(tree, ch, opts.maxPoints ?? ADVISOR_MAX_POINTS, opts.kinds ?? ADVISOR_KINDS);
  const defBase = opts.defence ? opts.defence([]) : null; // H6: the max hits now
  const candidates = paths.map((t): Candidate => {
    const n = byId.get(t.id) as TreeNode;
    const name = n[4] || kindName(n[3]);
    const extra = buildModPool({ tree: { ...ch, nodes: t.path }, weaponClass: opts.weaponClass }, tree, table).lines;
    const dps = scorer.dps([...lines, ...extra]);
    const gain = (dps / base - 1) * 100;
    const perPoint = gain / t.points;
    const counted: string[] = [];
    const uncounted: Uncounted[] = [];
    const defLines: string[] = [];
    for (const l of extra) {
      if (defBase && isDefenceModLine(l.line)) {
        defLines.push(l.line);
        continue;
      }
      const why = whyNot(l, scorer);
      if (why) uncounted.push({ line: l.line, from: l.from, why });
      else counted.push(l.line);
    }
    let defGain: number | null = null;
    let defType: string | null = null;
    const hits = defBase && defLines.length && opts.defence ? opts.defence(t.path) : null;
    for (const [k, v] of Object.entries(hits ?? {})) {
      const was = defBase?.[k] ?? 0;
      const g = was > 0 ? (v / was - 1) * 100 : null;
      if (g !== null && (defGain === null || g > defGain)) {
        defGain = g;
        defType = k;
      }
    }
    const def = defGain !== null && Math.abs(defGain) >= 0.05 ? '; ' + pct(defGain) + ' biggest ' + defType + ' hit' : '';
    const travel = t.points - 1;
    const left = uncounted.length ? '; ' + plural(uncounted.length, 'line') + ' not counted' : '';
    const change = Math.abs(gain) < 0.05 ? 'no change to damage a second from the lines the app reads' : pct(gain) + ' damage a second';
    const reason = name + ' (' + kindName(n[3]) + '): ' + change + ' for ' + plural(t.points, 'point') + ' (' + pct(perPoint) + ' a point' + (travel ? ', ' + plural(travel, 'travel node') : '') + ')' + def + left + '.';
    const note = cleanNote('Node Advisor: ' + pct(gain) + ' DPS (' + pct(perPoint) + '/pt, ' + t.points + ' pt' + (t.points === 1 ? '' : 's') + ') - ' + name + def + left).slice(0, NOTE_MAX);
    return { id: t.id, name, kind: n[3], path: t.path, points: t.points, dps, gain, perPoint, counted, uncounted, reason, note, defGain, defType, defLines };
  });
  const key = opts.sort === 'defence' ? (c: Candidate): number => c.defGain ?? -1e9 : opts.sort === 'gain' ? (c: Candidate): number => c.gain : (c: Candidate): number => c.perPoint;
  candidates.sort((a, b) => key(b) - key(a) || b.gain - a.gain || a.points - b.points || a.id - b.id);
  return { status: 'ok', base, candidates: opts.limit ? candidates.slice(0, opts.limit) : candidates, reached: paths.length };
}
