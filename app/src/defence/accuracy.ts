// Monster accuracy by monster level (D3). The numbers are the table Path of Building 2 exports from the game's own
// data, kept in each rule pack (rule monster.accuracy_table) with its source. A typed accuracy always wins over the level.
import { findRule } from './pack';
import type { Confidence, MechanicsPack } from './types';

export interface RuleNote { id: string; confidence: Confidence; claim: string }
export const ACCURACY_BADGE = 'Derived from Path of Building';
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function ruleNote(pack: MechanicsPack, id: string): RuleNote | null {
  const r = findRule(pack, id);
  return r ? { id, confidence: r.confidence, claim: r.sources[0]?.claim ?? '' } : null;
}

export interface AccuracyTable { values: number[]; firstLevel: number; pickerMaxLevel: number; note: RuleNote }
export function accuracyTable(pack: MechanicsPack): AccuracyTable | null {
  const r = findRule(pack, 'monster.accuracy_table');
  const p = r?.params;
  if (!r || !p || typeof p.table !== 'string' || !fin(p.firstLevel) || !fin(p.pickerMaxLevel)) return null;
  const values = p.table.split(',').map(Number);
  if (!values.every(fin)) return null;
  return { values, firstLevel: p.firstLevel, pickerMaxLevel: p.pickerMaxLevel, note: ruleNote(pack, r.id) as RuleNote };
}

export function monsterAccuracy(pack: MechanicsPack, level: number): number | null {
  const t = accuracyTable(pack);
  const v = t && Number.isInteger(level) ? t.values[level - t.firstLevel] : undefined;
  return v === undefined ? null : v;
}

export interface AccuracyInfo {
  used: number | null; source: 'typed' | 'level' | 'none'; level: number | null; fromLevel: number | null;
  minLevel: number | null; maxLevel: number | null; badge: string; confidence: Confidence; origin: RuleNote | null;
}
// typed: the number the user typed (or null). level: the monster level picked (or null). With neither, nothing is used.
export function resolveAccuracy(pack: MechanicsPack, typed: number | null, level: number | null): AccuracyInfo {
  const t = accuracyTable(pack);
  const fromLevel = level !== null && fin(level) ? monsterAccuracy(pack, level) : null;
  return {
    used: typed ?? fromLevel, source: typed !== null ? 'typed' : fromLevel !== null ? 'level' : 'none', level, fromLevel,
    minLevel: t?.firstLevel ?? null, maxLevel: t?.pickerMaxLevel ?? null, badge: ACCURACY_BADGE, confidence: t?.note.confidence ?? 'unverified', origin: t?.note ?? null,
  };
}
