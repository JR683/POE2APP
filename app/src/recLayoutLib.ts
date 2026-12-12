// REC3: the Recommendations layout. Jump bar sections and the gear slot filter (all slots, or one slot, with the weakest slots marked).
import type { SlotGroup } from './recAdvice';

export const REC_SECTIONS = [
  { id: 'rec-gaps', label: 'Defence Gaps' },
  { id: 'rec-weakest', label: 'Weakest Gear' },
  { id: 'rec-gear', label: 'Gear Stats' },
  { id: 'rec-supports', label: 'Supports' },
  { id: 'rec-passives', label: 'Passives' },
];

const KEYS: [RegExp, string][] = [
  [/^(weapon\s*2|off|quiver|shield|focus)/i, 'off'],
  [/^weapon/i, 'weapon'],
  [/^body/i, 'body'],
  [/^helm/i, 'helmet'],
  [/^glove/i, 'gloves'],
  [/^boot/i, 'boots'],
  [/^belt/i, 'belt'],
  [/^(ring|amulet)/i, 'jewellery'],
];

// One key per slot, so a worn slot (Ring 1) and a stats group (Rings and Amulet) can be matched.
export const slotKey = (name: string): string => KEYS.find(([re]) => re.test(name))?.[1] ?? name.toLowerCase();

// True when the stats group covers one of the weakest worn slots.
export const isWeakSlot = (group: string, weakSlots: string[]): boolean => weakSlots.some((s) => slotKey(s) === slotKey(group));

// The pill label: Off-hand (Shield or second weapon) is just Off-hand.
export const shortSlot = (name: string): string => name.replace(/\s*\(.*\)\s*$/, '');

// all = every slot; a slot name = just that slot; a name that is not in the list falls back to all.
export function pickSlots(groups: SlotGroup[], sel: string): { sel: string; shown: SlotGroup[] } {
  const one = sel === 'all' ? undefined : groups.find((g) => g.slot === sel);
  return one ? { sel, shown: [one] } : { sel: 'all', shown: groups };
}
