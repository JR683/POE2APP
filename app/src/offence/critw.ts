// CRITW10: Critical Weakness (1.0). While the enemy is Critically Weak, each stack adds flat total critical hit chance to your hits, up to a
// number of stacks. Both numbers come from the pack rule critweakness (totalCritPctPerStack, stacks), never from code. The flat chance is
// added after the increased critical chance scaling (it is not multiplied by it) and the total stays at most 100%, as in Path of Building.
// It is on when Path of Building's "Is the enemy Critically Weak" option was ticked; its stacks option, when left empty, is the maximum.
import { findRule } from '../defence/pack';
import type { MechanicsPack } from '../defence/types';
import type { Offence } from './skills';

export interface WeakSource {
  config?: Record<string, boolean | number>;
}
export interface WeakRule {
  perStack: number;
  max: number;
}

// The pack's numbers; null without the rule, so Critical Weakness is then not counted.
export function weakRuleOf(pack: MechanicsPack | null): WeakRule | null {
  const p = pack ? findRule(pack, 'critweakness')?.params : undefined;
  const perStack = Number(p?.totalCritPctPerStack);
  const max = Number(p?.stacks);
  return Number.isFinite(perStack) && perStack > 0 && Number.isFinite(max) && max > 0 ? { perStack, max } : null;
}
// The stacks Path of Building uses: 0 when the option is off, the number typed (kept between 0 and the maximum), or the maximum when none is typed.
export function weakStacks(config: WeakSource['config'], max: number): number {
  if (config?.conditionEnemyCriticalWeakness !== true) return 0;
  const typed = config.enemyCriticalWeaknessStacks;
  return typeof typed === 'number' && Number.isFinite(typed) ? Math.max(0, Math.min(max, typed)) : max;
}
// The flat critical hit chance, in percent, that Critical Weakness adds.
export function weakFlat(config: WeakSource['config'], pack: MechanicsPack | null): number {
  const rule = weakRuleOf(pack);
  return rule ? rule.perStack * weakStacks(config, rule.max) : 0;
}
// The offence with critWeak set (percent), or the same offence when there is nothing to add.
export function withWeak(o: Offence | undefined, src: WeakSource, pack: MechanicsPack | null): Offence | undefined {
  const flat = weakFlat(src.config, pack);
  return o && flat > 0 ? { ...o, critWeak: flat } : o;
}
// A character as the Offence tab reads it, with that done to its offence.
export function weakCharacter<T extends WeakSource & { offence?: Offence }>(c: T | null, pack: MechanicsPack | null): T | null {
  return c ? { ...c, offence: withWeak(c.offence, c, pack) } : c;
}
