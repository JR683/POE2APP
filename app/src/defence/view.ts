// Defence view model (D3a2): turns a character, a rule pack and a few example inputs into the plain numbers the
// Defence tab will show. No React and no fetching. Every game number comes from the pack or from Path of Building.
import { ailmentDamage } from './ailments';
import { accuracyTable, resolveAccuracy, ruleNote } from './accuracy';
import type { AccuracyInfo, RuleNote } from './accuracy';
import type { Ailment } from './ailments';
import { HIT_SOURCES, avoidance, hitReport } from './avoidance';
import { findRule } from './pack';
import { buildRecovery } from './recoveryView';
import type { RecoveryView } from './recoveryView';
import { armourReduction, takeHit } from './pipeline';
import { maxHit } from './pools';
import { profileFromPob } from './profile';
import { TREE_SLOT, classifyMods, treeModLines } from './mods';
import type { ModLine } from './mods';
import type { TreeData } from '../treeDataLib';
import { DAMAGE_TYPES, RES_TYPES } from './types';
import type { Confidence, DmgType, HitSource, MechanicsPack, ResType, TraceStep } from './types';

export interface ViewInput { type: DmgType; size: number; accuracy: number | null; level: number | null }
export interface CharacterLike { level: number; defence?: Record<string, number>; config?: Record<string, boolean | number>; defenceMods?: ModLine[]; tree?: { nodes: number[] } }

const CURVE_SIZES = [100, 200, 400, 700, 1000, 2000, 4000, 7000, 10000, 20000];

const notes = (pack: MechanicsPack, ids: string[]): RuleNote[] => [...new Set(ids)].sort().map((i) => ruleNote(pack, i)).filter((n): n is RuleNote => n !== null);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const fmt = (x: number) => Math.round(x).toLocaleString('en-US');

export function defaultInput(character: CharacterLike, pack: MechanicsPack): ViewInput {
  const t = accuracyTable(pack);
  const level = t ? Math.min(t.pickerMaxLevel, Math.max(t.firstLevel, Math.round(character.level))) : null;
  const life = character.defence?.Life;
  return { type: 'physical', size: fin(life) && life > 1 ? Math.round(life / 2) : 100, accuracy: null, level };
}

export interface TraceRow { stage: number; layer: string; change: string; why: string | null; applies: boolean; rules: RuleNote[] }
export interface MaxHitRow { type: DmgType; hit: number; deflectedHit: number; pob: number | null; diffPct: number | null; confidence: Confidence; maxAssumed: boolean; weakest: boolean }
export interface HitRow { source: HitSource; label: string; evadePct: number; blockPct: number; landsPct: number; expected: number } // H5
export interface ResistRow { type: ResType; shown: number; max: number; over: number; maxAssumed: boolean; penetration: number | null }
export interface AilmentRow { ailment: Ailment; label: string; from: DmgType; size: number; perSecond: number; durationSec: number; total: number; lifeLeft: number; esLeft: number; wardLeft: number; survived: boolean; confidence: Confidence; notes: string[]; rules: RuleNote[]; net: number; regenPerSec: number; regenCut: number; regenSec: number }

export interface DefenceView {
  packId: string; patch: string; input: ViewInput; confidence: Confidence;
  accuracy: AccuracyInfo;
  pools: { life: number; energyShield: number; ward: number; mana: number; total: number; rules: RuleNote[] };
  maxHits: MaxHitRow[]; weakest: DmgType; resists: ResistRow[];
  armour: { armour: number; k: number | null; reductionPct: number; pobTotal: number | null; pobEnemyHit: number | null; pobArmourPct: number | null; extraPdr: number; extraOrigin: string | null; derived: boolean; capPct: number | null; curve: Array<{ size: number; reductionPct: number }>; rules: RuleNote[] };
  avoid: { evadePct: number; deflectPct: number; blockPct: number; landsPct: number; evasion: number; deflectionRating: number; worst: number; expected: number; notes: string[]; rules: RuleNote[]; byHit: HitRow[] };
  example: { type: DmgType; size: number; taken: number; expected: number; lifeLeft: number; esLeft: number; wardLeft: number; survived: boolean; margin: number };
  ailments: AilmentRow[]; trace: TraceRow[]; recovery: RecoveryView | null; notCalculated: string[]; assumptions: string[];
  mods: { read: boolean; armour: string[]; shift: string[]; note: string; rules: RuleNote[] };
}
export type DefenceViewResult = { ok: true; view: DefenceView } | { ok: false; reason: string };

const LAYER: Record<string, string> = { 'taken as': 'Damage taken as', 'damage reduction': 'Armour', 'extra PDR': 'Extra physical reduction', armour: 'Armour', resistance: 'Resistance', 'damage taken': 'Damage taken modifiers', 'energy shield': 'Energy Shield', 'runic ward': 'Runic Ward', life: 'Life' };
const NOT_CALCULATED = [
  // H6: Armour applies to, damage taken as and Recoup are now read from the items and the allocated passive tree (mods.ts).
  'Guard and Nightguard (Guard from flasks or blocking, Nightguard on the Lich) are known but not in the maths',
  'Leech, flask and charm recovery, Energy Shield recharge speed mods, and Recoup as Mana or Energy Shield',
  'Necrotic Poison (new in 1.0, does not count toward the poison limit) and Electrocute (the notes give no numbers) are known but not in the maths',
];

function row(s: TraceStep, pack: MechanicsPack): TraceRow {
  const extra = s.layer === 'extra PDR';
  return { stage: s.stage, layer: LAYER[s.layer] ?? cap(s.layer), change: extra ? `${s.before.toFixed(2)}%` : s.applies ? `${fmt(s.before)} to ${fmt(s.after)}` : 'no change', why: s.note ?? s.whyNot ?? null, applies: s.applies, rules: notes(pack, s.ruleIds) };
}

// H6: tree is the passive tree data (loadTree); with it, the character's allocated tree and ascendancy lines are read too.
export function buildDefenceView(character: CharacterLike, pack: MechanicsPack, input: ViewInput, tree: TreeData | null = null): DefenceViewResult {
  const d = character.defence;
  if (!d || !fin(d.Life) || d.Life <= 0) return { ok: false, reason: 'This character was saved without defence numbers. Import the Path of Building 2 code again.' };
  const config = character.config ?? {};
  const profile = profileFromPob(d, pack, config);
  // D5: Armour applies to and damage taken as, from the worn items and socketed jewels.
  const fromTree = treeModLines(tree, character.tree?.nodes); // H6
  const mods = classifyMods(character.defenceMods === undefined && !fromTree.lines.length ? undefined : [...(character.defenceMods ?? []), ...fromTree.lines], pack);
  profile.armourAppliesTo = mods.armourAppliesTo;
  profile.shift = mods.shift;
  profile.recovery = { ...(profile.recovery ?? { lifeRegen: 0, wardRegen: 0 }), recoup: mods.recoup }; // D6b: Recoup from item lines
  const said = (m: ModLine) => `${m.item} (${m.slot}): ${m.line}`;
  const items = new Set(mods.found.filter((m) => m.slot !== TREE_SLOT).map((m) => m.item)).size;
  const treeRead = [...mods.found, ...mods.recoupFound].filter((m) => m.slot === TREE_SLOT).length;
  const notCounted = fromTree.notCounted.length ? ` Not counted: ${fromTree.notCounted.map((m) => `${m.line} (${m.item})`).join('; ')}.` : '';
  const treeNote = !tree ? ' The passive tree is not read yet.' : !character.tree ? ' This character was saved without its passive tree, so tree lines are not read. Import the build again.' : (treeRead ? ` ${treeRead} line${treeRead > 1 ? 's' : ''} read from the allocated passive tree and ascendancy.` : ' None on the allocated passive tree and ascendancy.') + notCounted;
  const modNote = (character.defenceMods === undefined ? 'Saved before version 0.19.0, so item mods are not read. Import the build again.' : items ? `Armour and damage taken as mods read from ${items} equipped item${items > 1 ? 's' : ''}.` : 'No Armour applies to or damage taken as mods on the equipped items.') + treeNote;
  const type = DAMAGE_TYPES.includes(input.type) ? input.type : 'physical';
  const size = fin(input.size) && input.size >= 1 ? input.size : defaultInput(character, pack).size;
  const accuracy = resolveAccuracy(pack, fin(input.accuracy) && input.accuracy >= 0 ? input.accuracy : null, input.level);
  const used = accuracy.used;
  const ev = { kind: 'hit' as const, damage: { [type]: size }, enemy: used !== null ? { accuracy: used } : undefined };
  const rep = hitReport(profile, ev, pack);
  const w = rep.worst;
  // Max hits use Path of Building's own default enemy penetration so the numbers can be compared with its.
  const pen: Partial<Record<ResType, number>> = {};
  for (const [t, key] of [['fire', 'enemyFirePen'], ['cold', 'enemyColdPen'], ['lightning', 'enemyLightningPen']] as const) if (fin(config[key])) pen[t] = config[key] as number;
  const enemy = Object.keys(pen).length ? { pen } : undefined;
  const maxHits: MaxHitRow[] = DAMAGE_TYPES.map((t) => {
    const m = maxHit(profile, t, pack, { enemy });
    const pob = d[`${cap(t)}MaximumHitTaken`];
    return { type: t, hit: m.hit, deflectedHit: maxHit(profile, t, pack, { deflected: true, enemy }).hit, pob: fin(pob) ? pob : null, diffPct: fin(pob) && pob > 0 ? (m.hit / pob - 1) * 100 : null, confidence: m.confidence, maxAssumed: t !== 'physical' && profile.resist[t as ResType].maxAssumed, weakest: false };
  });
  const weakest = maxHits.reduce((a, b) => (b.hit < a.hit ? b : a)).type;
  maxHits.forEach((m) => (m.weakest = m.type === weakest));
  const resists: ResistRow[] = RES_TYPES.map((t) => {
    const r = profile.resist[t];
    return { type: t, shown: Math.min(r.total, r.max), max: r.max, over: Math.max(0, r.total - r.max), maxAssumed: r.maxAssumed, penetration: pen[t] ?? null };
  });
  const k = findRule(pack, 'armour.hit_dr')?.params.k;
  const pdrCap = findRule(pack, 'pdr.cap')?.params.maxPct;
  const pobHit = config.enemyPhysicalDamage;
  const pobTotal = d.PhysicalDamageReduction;
  const curve = CURVE_SIZES.map((h) => ({ size: h, reductionPct: (1 - takeHit(profile, { kind: 'hit', damage: { physical: h } }, pack).total / h) * 100 }));
  const ailments: AilmentRow[] = [];
  for (const [ailment, label, from] of [['bleed', 'Bleed', 'physical'], ['poison', 'Poison', 'physical'], ['ignite', 'Ignite', 'fire']] as const) {
    try {
      const a = ailmentDamage(profile, ailment, { [from]: size }, pack, { recover: true });
      ailments.push({ ailment, label, from, size, perSecond: a.perSecond, durationSec: a.durationSec, total: a.total, lifeLeft: a.pools.lifeLeft, esLeft: a.pools.esLeft, wardLeft: a.pools.wardLeft, survived: a.pools.survived, confidence: a.confidence, notes: a.notes, rules: notes(pack, a.ruleIds), net: a.net, regenPerSec: a.regen.perSec, regenCut: a.regen.cut, regenSec: a.regen.windowSec });
    } catch {
      // A pack without this ailment's rules simply has no row for it.
    }
  }
  const av = rep.avoid;
  // H5: Path of Building's own numbers by hit type (its default enemy, so no typed accuracy), when the export has them.
  const byHit: HitRow[] = profile.evadeBy || profile.spellBlockPct !== undefined ? HIT_SOURCES.map(({ source, label }) => {
    const a = avoidance(profile, { ...ev, enemy: undefined, source }, pack);
    return { source, label, evadePct: a.evadePct, blockPct: a.blockPct, landsPct: a.multiplier * 100, expected: w.hit.total * a.multiplier };
  }) : [];
  const rec = buildRecovery(profile, pack, { taken: w.hit.taken, total: w.hit.total, esLeft: w.pools.esLeft }, ailments.find((a) => a.ailment === 'bleed')?.perSecond ?? null);
  const roll = (stage: number, layer: string, pct: number, ruleId: string, on: string, off: string): TraceRow => ({ stage, layer, change: `${pct.toFixed(1)}%`, why: pct > 0 ? on : off, applies: pct > 0, rules: notes(pack, [ruleId]) });
  const trace: TraceRow[] = [
    ...(w.hit.trace.some((s) => s.layer === 'taken as') ? [] : [{ stage: 3, layer: 'Damage taken as', change: 'no change', why: 'No damage taken as mod for this hit type on the equipped items', applies: false, rules: notes(pack, ['order.stages']) }]),
    ...w.hit.trace.map((s) => row(s, pack)),
    roll(2, 'Evade', av.evadePct, 'evade.formula', 'A roll, so it counts in the expected number, not the worst case', 'No chance to evade this hit'),
    roll(6, 'Deflect', av.deflectPct, 'deflect.chance', 'A roll, so it counts in the expected number, not the worst case', 'No Deflection rating, so this layer does not apply'),
    roll(8, 'Block', av.blockPct, 'block.cap', 'A roll too. A blocked hit does nothing', 'No block chance on this build'),
    ...w.pools.trace.map((s) => row(s, pack)),
    ...(rec.row ? [rec.row] : []),
  ].sort((a, b) => a.stage - b.stage);
  return {
    ok: true,
    view: {
      packId: pack.id, patch: pack.patch, input: { type, size, accuracy: accuracy.source === 'typed' ? accuracy.used : null, level: input.level }, confidence: rep.confidence, accuracy,
      pools: { life: profile.life, energyShield: profile.energyShield, ward: profile.ward, mana: profile.mana, total: profile.life + profile.energyShield + profile.ward, rules: notes(pack, ['es.chaos_double', 'ward.runic']) },
      mods: { read: character.defenceMods !== undefined, armour: mods.found.filter((m) => Object.keys(m.armour).length).map(said), shift: mods.found.filter((m) => m.shift.length).map(said), note: modNote, rules: notes(pack, mods.ruleIds) },
      maxHits, weakest, resists,
      armour: {
        armour: profile.armour, k: fin(k) ? k : null, reductionPct: armourReduction(profile.armour, size, pack) * 100, pobTotal: fin(pobTotal) ? pobTotal : null, pobEnemyHit: fin(pobHit) ? pobHit : null,
        pobArmourPct: fin(pobHit) ? armourReduction(profile.armour, pobHit, pack) * 100 : null, extraPdr: profile.pdr, extraOrigin: profile.origin.pdr ?? null, derived: profile.origin.pdr?.startsWith('derived') === true,
        capPct: fin(pdrCap) ? pdrCap : null, curve, rules: notes(pack, ['armour.hit_dr', 'pdr.additive', 'pdr.cap']),
      },
      avoid: { evadePct: av.evadePct, deflectPct: av.deflectPct, blockPct: av.blockPct, landsPct: av.multiplier * 100, evasion: profile.evasion, deflectionRating: profile.deflectionRating, worst: w.hit.total, expected: rep.expectedTotal, notes: av.notes, rules: notes(pack, av.ruleIds), byHit },
      example: { type, size, taken: w.hit.total, expected: rep.expectedTotal, lifeLeft: w.pools.lifeLeft, esLeft: w.pools.esLeft, wardLeft: w.pools.wardLeft, survived: w.pools.survived, margin: w.pools.margin },
      ailments, trace, recovery: rec.view, notCalculated: NOT_CALCULATED, assumptions: [...new Set([...profile.assumptions, ...w.hit.assumptions])],
    },
  };
}
