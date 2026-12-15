// P11b: Node Advisor on the Passive tree, the data side. It loads the saved game data once (the same loaders the Offence tab uses),
// builds the character's main-skill scorer (the skill picked in Show skill, as on the Offence tab) and its tree and gear lines,
// runs adviseNodes (nodeAdvisor.ts), and adds a picked path with its note into the saved Build Planner plan.
import type { Plan, PlanPassive } from '../buildFileLib';
import { defaultPack, loadPacks } from '../defence/packLoader';
import type { MechanicsPack } from '../defence/types';
import { buildDefenceView, defaultInput } from '../defence/view';
import { loadGameIndex } from '../gameDataLib';
import type { GameIndex, ItemBase } from '../gameDataLib';
import { loadModTable } from '../modLinesLib';
import type { ModTable } from '../modLinesLib';
import { loadBases } from '../offence/bases';
import { critBonusOf } from '../offence/crit';
import { loadGemSet } from '../offence/gemLoader';
import type { GemSet } from '../offence/gemLoader';
import { loadMainPick, pickedOffence, resolvePick } from '../offence/mainPick';
import type { MainSave } from '../offence/mainPick';
import { buildModPool, loadTicks } from '../offence/modPool';
import { damageUse, loadSkills, weaponOf } from '../offence/skillMaths';
import { DEFAULT_PACK } from '../offence/useModel';
import type { Character } from '../pobImport';
import type { SkillData } from '../skillDataLib';
import type { TreeData } from '../treeDataLib';
import { adviseNodes, attackScorer, spellScorer } from './nodeAdvisor';
import type { Advice, AdviceOpts, Candidate, DefenceScorer } from './nodeAdvisor';

export interface AdvisorGame { bases: ItemBase[]; index: GameIndex | null; skills: SkillData | null; gems: GemSet | null; mods: ModTable | null; pack: MechanicsPack | null }
let once: Promise<AdvisorGame> | null = null;
export function loadAdvisorGame(): Promise<AdvisorGame> {
  once ??= Promise.all([loadBases(), loadGameIndex(), loadSkills(), loadGemSet(), loadModTable(), loadPacks().catch(() => ({ packs: [], errors: [] }))]).then(
    ([bases, index, skills, gems, mods, packs]) => ({ bases, index, skills, gems, mods, pack: defaultPack(packs)?.pack ?? null }),
  );
  return once;
}

export interface AdvisorResult { advice: Advice; skill: string; why: string }
export interface AdvisorIn { ticked?: string[]; main?: MainSave | null }
export function adviceFor(c: Character, tree: TreeData, g: AdvisorGame, opts: AdviceOpts = {}, given: AdvisorIn = {}): AdvisorResult {
  const a = { pack: DEFAULT_PACK, allProjectilesHit: false, critBase: critBonusOf(g.pack) }; // H2-2: spell crit nodes score
  const ticked = given.ticked ?? loadTicks();
  const main = given.main !== undefined ? given.main : loadMainPick();
  const o = c.offence ? pickedOffence(c.offence, resolvePick(c.offence, main).index, c.gear) : undefined;
  const pick = damageUse(o, g.gems, a);
  const use = pick.use;
  const rules = g.gems?.rules ?? [];
  const cls = g.bases.find((b) => b.name === o?.weapon?.base)?.itemClass ?? null;
  let scorer = spellScorer(use, rules, a, ticked);
  if (use.status === 'attack') {
    const ws = weaponOf(o, g.bases, g.index, g.pack);
    const entry = g.skills?.skills.find((s) => s.name === use.skill?.name);
    scorer = ws && entry ? attackScorer(use, entry, ws, rules, a, ticked) : null;
  }
  const lines = buildModPool({ ...c, offence: o, weaponClass: cls }, tree, g.mods).lines;
  const defence = opts.defence ?? defenceScorer(c, tree, g.pack); // H6
  return { advice: adviseNodes(tree, c.tree, g.mods, lines, scorer, { ...opts, weaponClass: cls, defence }), skill: use.name, why: pick.why };
}

// H6: the Defence tab's five max hits for the character with a path's nodes added to its allocated tree (buildDefenceView with the tree).
export function defenceScorer(c: Character, tree: TreeData, pack: MechanicsPack | null): DefenceScorer | undefined {
  const t0 = c.tree;
  if (!pack || !t0) return undefined;
  return (path) => {
    const ch = { ...c, tree: { ...t0, nodes: [...t0.nodes, ...path] } };
    const r = buildDefenceView(ch, pack, defaultInput(ch, pack), tree);
    return r.ok ? Object.fromEntries(r.view.maxHits.map((m) => [m.type, m.hit])) : null;
  };
}

// The plan with the path's nodes added (in GGG's string ids, as the .build file needs) and the note on the target node.
// Nodes already in the plan keep their notes; only the target's note is set. Null when the tree has no string id for a path node.
export function addAdviceToPlan(plan: Plan, tree: TreeData, item: Candidate): Plan | null {
  const byId = new Map(tree.nodes.map((n) => [n[0], n] as const));
  const passives: PlanPassive[] = plan.passives.map((p) => ({ ...p }));
  for (const id of item.path) {
    const n = byId.get(id);
    if (!n || !n[8]) return null;
    const note = id === item.id ? item.note : null;
    const had = passives.find((p) => p.id === n[8]);
    if (had) {
      if (note !== null) had.note = note;
    } else passives.push({ id: n[8], node: id, name: n[4] || n[8], kind: n[3], auto: '', note: note ?? '' });
  }
  return { ...plan, passives };
}
