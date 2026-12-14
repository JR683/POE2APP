// O8a: the check against Path of Building at the bottom of the main skill card (approved mockups O8-A and O8-A2).
// It compares the app's average hit, uses a second and hit DPS with the numbers Path of Building exported,
// against Path of Building's own enemy. A match is only claimed when every line of the build was counted.
import { againstEnemy, cursesFor } from './curses';
import { buildEnemy, choiceFrom } from './enemy';
import { ledgerIds } from './gemChecks';
import type { Enemy } from './enemy';
import type { GemSet } from './gemLoader';
import type { Offence } from './skills';
import type { Fx } from './supportsView';
import type { UseResult } from './useModel';
import type { Crit } from './crit';
import { fmt } from './view';

export type CheckState = 'match' | 'differ' | 'cannot' | 'zero' | 'picked';
export interface CheckRow {
  label: string;
  app: string;
  pob: string;
  diff: string;
  fx: Fx;
}
export interface CheckSave {
  ids: string[];
  prints: Record<string, string>;
  patch: string;
  how: string;
}
export interface PobCheck {
  state: CheckState;
  label: string;
  text: string;
  appHead: string;
  pobHead: string;
  rows: CheckRow[];
  missing: string[];
  note: string;
  match: boolean;
  save: CheckSave | null;
}
// The player level, the monster tables and the armour rule's K, from the Offence tab.
export interface CheckCtx {
  level?: number;
  tables?: Record<string, number[]> | null;
  armourK?: number;
  picker?: boolean;
}
export interface CheckIn extends CheckCtx {
  o: Offence;
  set: GemSet;
  name: string;
  r: UseResult;
  crit?: Crit | null; // HIT3
  hit?: number; // H4: the app's hit chance, when it counts one
  missing: string[];
}

const n1 = (v: number): string => fmt(v, 1);
const IMPORT_AGAIN =
  "Path of Building's enemy: this import is from before 0.21.50, so its enemy settings were not read. Import again.";
const DOT = ' \u00b7 ';

// The missing lines of a weapon attack: its supports and critical hits (the tree and gear lines are counted since HIT2).
export function attackMissing(supports: string[], crits = false): string[] {
  const out = supports.length ? [`supports on weapon attacks (${supports.join(', ')})`] : [];
  return crits ? out : [...out, 'critical hits']; // HIT3: crits are counted when the rules for the patch give the bonus
}
// The missing lines of a spell, from its card's not-counted text. The check itself applies the enemy.
export function spellMissing(notCounted: string): string[] {
  return notCounted.split(DOT).filter((x) => x && x !== 'enemy resistances');
}
// The tolerance from dmg-rules.json (check.tolerancePct), 1% without it.
export const toleranceOf = (set: GemSet): number => set.dmg?.tolerance ?? 1;

function pobEnemy(i: CheckIn): Enemy | null {
  if (!i.o.enemy) return null;
  const e = buildEnemy(i.set.dmg, choiceFrom(i.set.dmg, i.o.enemy), i.level ?? 80, i.tables ?? undefined);
  return e && i.o.enemy?.brokenInc ? { ...e, broken: i.o.enemy.brokenInc } : e; // FBA10
}
function pct(app: number, pob: number): number {
  return pob > 0 ? ((app - pob) / pob) * 100 : 0;
}
function signed(p: number): string {
  const v = Math.abs(p) < 0.05 ? 0 : p;
  return `${v > 0 ? '+' : ''}${fmt(v, 1)}%`;
}

// The check for one shown skill against what Path of Building exported for its main skill.
export function pobCheck(i: CheckIn): PobCheck {
  // MS1: when a skill is picked in Show skill, pobMain is Path of Building's own main skill and the numbers are not for the shown one.
  const picked = i.o.pobMain !== undefined;
  const pobName = i.o.groups[(i.o.pobMain ?? i.o.main) - 1]?.name ?? '';
  const st = i.o.stats;
  const hc = st.HitChance ?? 100; // HIT3: Path of Building's DPS counts misses; divided by its hit chance, hits that land are compared
  const pob = [st.AverageHit ?? 0, st.Speed ?? 0, i.hit !== undefined ? st.TotalDPS ?? 0 : hc > 0 ? (st.TotalDPS ?? 0) / (hc / 100) : 0]; // H4: with the app's own hit chance both count misses
  const e = pobEnemy(i);
  const vs = e ? againstEnemy(i.r, e, cursesFor(i.o, i.set).curses, i.armourK ?? 0) : null;
  const app = [vs ? vs.perHit : i.r.perHit, i.r.usesPerSecond, vs ? vs.perSecond.one * ((i.hit ?? 100) / 100) : i.r.perSecond.one];
  const missing = e ? [...i.missing] : [...i.missing, IMPORT_AGAIN];
  const same = !picked && pobName === i.name;
  const tol = toleranceOf(i.set);
  const zero = pob.every((v) => !(v > 0));
  const diffs = app.map((v, k) => pct(v, pob[k]));
  const within = diffs.every((d, k) => pob[k] > 0 && Math.abs(d) <= tol);
  const state: CheckState = picked ? 'picked' : stateOf(same, zero, missing.length > 0, within);
  const fxOf = (k: number): Fx => {
    if (!same) return { text: picked ? 'different main skill' : 'not the same skill', tone: 'nc' };
    if (!(pob[k] > 0)) return { text: 'Path of Building gave 0', tone: 'nc' };
    if (missing.length) return { text: 'cannot compare yet', tone: 'nc' };
    return Math.abs(diffs[k]) <= tol
      ? { text: `within ${fmt(tol)}%`, tone: 'more' }
      : { text: 'differs', tone: 'less' };
  };
  const labels = ['Average hit', 'Uses a second', 'Hit DPS'];
  const shown = (v: number, k: number): string => (k === 1 ? fmt(v, v < 1 ? 3 : 2) : n1(v));
  const rows = labels.map((label, k) => ({
    label,
    app: shown(app[k], k),
    pob: shown(pob[k], k),
    diff: same && pob[k] > 0 ? signed(diffs[k]) : '',
    fx: fxOf(k),
  }));
  if (i.crit) rows.push(...critRows(i.crit, st, same, i.hit));
  const where = e ? `against its own enemy (${e.label.toLowerCase()}, level ${e.level})` : 'before the enemy';
  const text = textOf(state, i.name, pobName, where, tol);
  const LABELS: Record<CheckState, string> = {
    match: `WITHIN ${fmt(tol)}%`,
    differ: 'DIFFERS',
    zero: 'NOTHING TO COMPARE',
    cannot: 'CANNOT COMPARE YET',
    picked: 'DIFFERENT MAIN SKILL',
  };
  const label = LABELS[state];
  const pick = i.picker ? ', not the enemy picked above' : '';
  const claim = 'A match is only claimed when every line of the build was counted.';
  const keep = 'Numbers only: the share code is never kept.';
  const note = `The check uses Path of Building's own enemy${pick}. ${claim} ${keep}`;
  return {
    state,
    label,
    text,
    appHead: same ? 'This app' : `This app (${i.name})`,
    pobHead: same ? 'Path of Building' : `Path of Building (${pobName || 'no main skill'})`,
    rows,
    missing,
    note,
    match: state === 'match',
    save: state === 'match' ? saveOf(i, tol) : null,
  };
}

// HIT3: the crit and hit chance rows (mockup HIT-B), Path of Building's CritChance, CritMultiplier and HitChance beside the app's.
function critRows(c: Crit, st: Offence['stats'], same: boolean, hit?: number): CheckRow[] {
  const pc = st.CritChance ?? 0;
  const pb = ((st.CritMultiplier ?? 1) - 1) * 100;
  const hc = st.HitChance ?? 100;
  const fx = (eq: boolean): Fx => (!same ? { text: 'not the same skill', tone: 'nc' } : eq ? { text: 'same', tone: 'more' } : { text: 'differs', tone: 'less' });
  return [
    { label: 'Critical hit chance', app: `${fmt(c.chance, 2)}%`, pob: `${fmt(pc, 2)}%`, diff: '', fx: fx(Math.abs(c.chance - pc) < 0.05) },
    { label: 'Critical bonus damage', app: `+${fmt(c.bonus)}%`, pob: `+${fmt(pb)}%`, diff: '', fx: fx(Math.abs(c.bonus - pb) < 0.5) },
    hit !== undefined
      ? { label: 'Hit chance', app: `${fmt(hit)}%`, pob: `${fmt(hc)}%`, diff: '', fx: fx(Math.abs(hit - hc) < 0.5) } // H4: the app's own hit chance
      : { label: 'Hit chance', app: '100% (every hit lands)', pob: `${fmt(hc)}%`, diff: '', fx: hc < 100 ? { text: 'its DPS is divided by it', tone: 'none' } : fx(true) },
  ];
}

// O8b: what a match saves on this device: the gems it covered, by fingerprint, and the data patch.
function saveOf(i: CheckIn, tol: number): CheckSave {
  const g = i.set.gems;
  const how = `matched Path of Building within ${fmt(tol)}% (${i.name})`;
  return { ids: ledgerIds(i.o, i.set, i.name), prints: g?.prints ?? {}, patch: g?.dataPatch ?? 'unknown', how };
}
function stateOf(same: boolean, zero: boolean, missing: boolean, within: boolean): CheckState {
  if (!same) return 'cannot';
  if (zero) return 'zero';
  if (missing) return 'cannot';
  return within ? 'match' : 'differ';
}

function textOf(state: CheckState, name: string, pobName: string, where: string, tol: number): string {
  if (state === 'picked') {
    const pob = pobName || 'no skill';
    const you = `You picked ${name} here, but Path of Building's numbers are for ${pob}, the main skill there.`;
    return `${you} To check ${name} against Path of Building, make it the main skill there and import again. Or pick ${pob} in Show skill.`;
  }
  if (state === 'match') {
    return `The app's numbers for this exact setup match what Path of Building exported, ${where}.`;
  }
  if (state === 'zero') return `Path of Building gave 0 for ${name}, so there is nothing to compare.`;
  if (state === 'differ') {
    const off = `The app and Path of Building differ by more than ${fmt(tol)}%, ${where}.`;
    return `${off} Something in this setup is counted differently.`;
  }
  if (pobName !== name) {
    const pob = pobName || 'no skill';
    const there = `Path of Building's numbers are for ${pob}, the main skill there.`;
    const here = `The app shows ${name}, because it does not work out ${pob}.`;
    return `${there} ${here} To check ${name}, make it the main skill in Path of Building and import again.`;
  }
  return `Some lines of this setup are not counted yet, so a match cannot be claimed. The numbers are ${where}.`;
}
