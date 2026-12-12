// FBA10: Fully Broken Armour (1.0). With the enemy's armour fully broken, the enemy takes increased physical damage from hits and its armour
// no longer cuts them. The base number is the pack rule armour.fully_broken (physTakenIncPct), never a number in code; "N% increased effect of
// Fully Broken Armour" lines on your gear scale it. It is on when Path of Building's "Enemy Armour is fully broken" option was ticked.
import { findRule } from '../defence/pack';
import type { MechanicsPack } from '../defence/types';
import type { GearItem } from '../gear';
import { gearCounts } from './modPool';
import type { Offence } from './skills';

export interface FbaSource {
  config?: Record<string, boolean | number>;
  gear?: GearItem[];
}
const EFFECT = /^(?:Bonded:\s*)?(\d+(?:\.\d+)?)%\s+(increased|reduced)\s+effect of Fully Broken Armour\.?\s*$/i;

// The pack's base: the physical damage the enemy takes, in percent, once its armour is fully broken (0 when the pack has no such rule).
export const fbaBase = (pack: MechanicsPack | null): number => {
  return pack ? Number(findRule(pack, 'armour.fully_broken')?.params.physTakenIncPct) || 0 : 0;
};
// Path of Building: the "fully broken" option is ticked and no partial armour break count (1 or more) turns it off.
export const fullyBroken = (config: FbaSource['config']): boolean => {
  return config?.conditionEnemyArmourBroken === true && !(Number(config?.multiplierArmourBreak) >= 1);
};
// The total "increased effect of Fully Broken Armour" in percent (reduced counts as minus).
export function fbaEffect(lines: string[]): number {
  let sum = 0;
  for (const text of lines) {
    const m = EFFECT.exec(text.trim());
    if (m) sum += (m[2].toLowerCase() === 'reduced' ? -1 : 1) * Number(m[1]);
  }
  return sum;
}
// The offence with the enemy's physical taken increase set (brokenInc, percent), or the same offence when it is not fully broken.
// Not counted yet: Path of Building's extra flags that spread the increase to all hit damage or to cold, fire and lightning.
export function withBroken(o: Offence | undefined, src: FbaSource, pack: MechanicsPack | null): Offence | undefined {
  const base = fbaBase(pack);
  if (!o || !o.enemy || !(base > 0) || !fullyBroken(src.config)) return o;
  const lines = (src.gear ?? []).filter((g) => gearCounts(g.slot, o.weaponSet)).flatMap((g) => g.lines.map((l) => l.text));
  const inc = base * Math.max(0, 1 + fbaEffect(lines) / 100);
  return { ...o, enemy: { ...o.enemy, brokenInc: inc } };
}
// A character as the Offence tab reads it, with that done to its offence.
export function brokenCharacter<T extends FbaSource & { offence?: Offence }>(c: T | null, pack: MechanicsPack | null): T | null {
  return c ? { ...c, offence: withBroken(c.offence, c, pack) } : c;
}
