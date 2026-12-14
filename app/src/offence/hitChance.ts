// H4: chance to hit with attacks against the picked enemy's Evasion, with the PoE2 1.0 formula of Path of Building (PoE2), dev branch:
// calcs.hitChance in src/Modules/CalcDefence.lua: round(accuracy x 1.25 / (accuracy + evasion x 0.3) x 100), at least 5% and at most 100%,
// used for attacks in src/Modules/CalcOffence.lua (AccuracyHitChance). Accuracy is 6 a level above 1 (accuracy_rating_per_level in
// src/Data/Misc.lua, added in CalcSetup.lua) plus 6 a point of Dexterity (AccuracyPerDexBase in src/Modules/Data.lua, added in CalcPerform.lua),
// plus flat Accuracy lines, times increased Accuracy. Path of Building's default enemy is 2 metres away (enemyDistance 20), where the distance
// penalty has not started yet (AccuracyFalloffStart 20), so no distance penalty is counted.
import type { AtkRow } from './attackView';
import { fmt } from './view';

export const ACC_PER_LEVEL = 6;
export const ACC_PER_DEX = 6;
export interface HitChance { level: number; dex: number; flat: number; inc: number; accuracy: number; evasion: number; chance: number }

// Path of Building's calcs.hitChance, in percent.
export function hitChancePct(evasion: number, accuracy: number): number {
  if (accuracy < 0) return 5;
  return Math.max(Math.min(Math.round(((accuracy * 1.25) / (accuracy + evasion * 0.3)) * 100), 100), 5);
}

export function accuracyOf(level: number, dex: number, flat = 0, inc = 0): number {
  return Math.max(0, Math.floor((ACC_PER_LEVEL * (level - 1) + ACC_PER_DEX * dex + flat) * (1 + inc / 100)));
}

// Null when the level, Dexterity (saved from 0.23.8 on) or the enemy Evasion (the monster tables) is not known: then every hit lands, as before.
export function hitChanceOf(level: number | undefined, dex: number | undefined, evasion: number | null | undefined, flat = 0, inc = 0): HitChance | null {
  if (level === undefined || dex === undefined || !Number.isFinite(dex) || evasion === null || evasion === undefined || !Number.isFinite(evasion)) return null;
  const accuracy = accuracyOf(level, dex, flat, inc);
  const eva = Math.max(0, Math.round(evasion));
  return { level, dex, flat, inc, accuracy, evasion: eva, chance: hitChancePct(eva, accuracy) };
}

// The Hit chance row of the attack card: hit = the average damage an attack does, misses counted.
export function hitRow(h: HitChance, perHit: number): AtkRow {
  return {
    gem: 'Hit chance', kind: '', sub: 'accuracy ' + fmt(h.accuracy) + ' against enemy Evasion ' + fmt(h.evasion),
    fx: [{ text: fmt(h.chance) + '% of attacks hit', tone: h.chance < 100 ? 'less' : 'more' }], hit: fmt((perHit * h.chance) / 100, 1), off: false,
  };
}

// The accuracy and hit chance lines of the maths.
export function hitTexts(h: HitChance): string[] {
  const base = '6 x ' + (h.level - 1) + ' levels + 6 x ' + h.dex + ' Dexterity' + (h.flat ? ' + ' + h.flat + ' flat' : '');
  return [
    'accuracy: ' + (h.inc ? '(' + base + ') x (1 + ' + h.inc + '%)' : base) + ' = ' + h.accuracy,
    'hit chance: 1.25 x ' + h.accuracy + ' / (' + h.accuracy + ' + 0.3 x ' + h.evasion + ' Evasion) = ' + h.chance + '% (at least 5%, at most 100%)',
  ];
}
