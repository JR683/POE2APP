// D8: Stun Threshold and Ailment Threshold lines on the allocated passive nodes (GGG's tree export), added to the worn gear lines.
// Socketed jewels are in the gear list (slot Jewel socket), so gearThresholdMods already reads them.
import type { GearItem } from '../gear';
import type { TreeData } from '../treeDataLib';
import type { MechanicsPack } from './types';
import { gearThresholdMods, thresholdLine, thresholds } from './stunDefence';
import type { ThresholdMods, Thresholds } from './stunDefence';

export interface ThresholdCharacter { defence?: Record<string, number>; gear?: GearItem[]; tree?: { nodes: number[] } }

const empty = (): ThresholdMods => ({ stunFlat: 0, stunInc: 0, ailFlat: 0, ailInc: 0, stunEs: 0, ailEs: 0, lines: [] });

// Sums the unconditional threshold lines of the allocated nodes. Lines that need a condition or scale with an attribute do not match, so they are not counted.
export function treeThresholdMods(tree: Pick<TreeData, 'nodes'> | null | undefined, ids: number[] | undefined): ThresholdMods {
  const out = empty();
  const want = new Set(ids ?? []);
  if (!tree || want.size === 0) return out;
  for (const node of tree.nodes) {
    if (!want.has(node[0])) continue;
    for (const line of node[5]) {
      const t = thresholdLine(line);
      if (!t) continue;
      out.stunFlat += t.stunFlat ?? 0;
      out.stunInc += t.stunInc ?? 0;
      out.ailFlat += t.ailFlat ?? 0;
      out.ailInc += t.ailInc ?? 0;
      out.stunEs += t.stunEs ?? 0;
      out.ailEs += t.ailEs ?? 0;
      out.lines.push(node[4] + ': ' + line);
    }
  }
  return out;
}

export function mergeThresholdMods(a: ThresholdMods, b: ThresholdMods): ThresholdMods {
  return {
    stunFlat: a.stunFlat + b.stunFlat, stunInc: a.stunInc + b.stunInc, ailFlat: a.ailFlat + b.ailFlat, ailInc: a.ailInc + b.ailInc,
    stunEs: a.stunEs + b.stunEs, ailEs: a.ailEs + b.ailEs, lines: [...a.lines, ...b.lines],
  };
}

export interface CharacterThresholds { t: Thresholds | null; gear: ThresholdMods; tree: ThresholdMods; es: number }

// Life from the defence numbers, then worn gear and socketed jewels plus the passive tree, one set of totals for every card that shows the thresholds.
export function characterThresholds(character: ThresholdCharacter, tree: Pick<TreeData, 'nodes'> | null | undefined, pack: MechanicsPack): CharacterThresholds {
  const d = character.defence ?? {};
  const life = typeof d.Life === 'number' ? d.Life : 0;
  const es = typeof d.EnergyShield === 'number' ? d.EnergyShield : 0;
  const gear = gearThresholdMods(character.gear);
  const fromTree = treeThresholdMods(tree, character.tree?.nodes);
  return { t: thresholds(life, mergeThresholdMods(gear, fromTree), pack, es), gear, tree: fromTree, es };
}
