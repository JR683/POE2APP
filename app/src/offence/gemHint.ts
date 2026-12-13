// KI3: the hint for builds Path of Building left gems out of. It does not know brand new 1.0 gems, so they are missing from its code; the app
// cannot get them back, but it can say so and point to My skills & supports. Plain data; GemHint.tsx draws it.
import type { Offence } from './skills';

export interface GemHintView { level: 'warn' | 'info'; text: string }

const WHY = 'Path of Building leaves out gems it does not know yet, which includes brand new 1.0 skills.';
const DPS = ['TotalDPS', 'CombinedDPS', 'FullDPS'];

// Null when there is nothing to say (no offence data, or the player already picked skills in the app).
export function gemHint(o: Offence | undefined, here = false): GemHintView | null {
  if (!o || o.groups.some((g) => g.source === 'manual')) return null;
  const act = here ? 'Pick your skill and its supports in the box below.' : 'Add your skill and its supports under My skills & supports.';
  if (!o.groups.some((g) => g.name)) return { level: 'warn', text: 'Path of Building exported no skills for this build. ' + WHY + ' ' + act };
  const name = o.groups[o.main - 1]?.name || 'the main skill';
  if (DPS.every((k) => !(o.stats[k] > 0))) return { level: 'warn', text: 'Path of Building exported 0 DPS for ' + name + '. ' + WHY + ' ' + act };
  return { level: 'info', text: 'Is a skill missing? ' + WHY + ' ' + act };
}
