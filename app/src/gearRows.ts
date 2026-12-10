// P10b: the rows of the "Gear notes in the file" card (pure, so it is tested without a screen) and the change that sets your own note on a slot.
import { GEAR_ORDER, NOTE_MAX, SLOT_LABELS, cleanNote, itemSlotNotes, slotBlocks } from './buildFileLib';
import type { GearBlock } from './gearBlocks';
import type { Plan } from './buildFileLib';

export interface GearRow { id: string; label: string; blocks: GearBlock[]; worn: boolean; sub: string; mine: string }

const COUNT = ['none', 'one', 'two', 'three', 'four'];

// One row per slot: the item blocks (GN1: item, skills, supports; or a worn item with its lines), a short line about how the file names the slot, and your own note. Slots that only appear
// when an item grants a skill there (Flask1, Charm1) come after the usual ten.
export function gearRows(plan: Plan): GearRow[] {
  const auto = new Map(itemSlotNotes(plan).map((s) => [s.inventory_id, s]));
  const blocks = new Map(slotBlocks(plan));
  const ids = [...GEAR_ORDER, ...[...auto.keys()].filter((id) => !GEAR_ORDER.includes(id))];
  return ids.map((id) => {
    const s = auto.get(id);
    const bs = blocks.get(id) ?? [];
    const worn = bs.length > 0 && bs.every((b) => !b.skills.length);
    const items = bs.map((b) => b.name);
    let sub = 'no item skill';
    if (s && worn) sub = 'from your worn item, no item skill';
    else if (s) sub = s.unique_name ? `unique name in the file: ${s.unique_name}` : items.length > 1 ? `${items.join(' and ')}, one entry; no unique name because ${COUNT[items.length] ?? items.length} items feed it` : items[0] ?? '';
    return { id, label: SLOT_LABELS[id] ?? id, blocks: bs, worn, sub, mine: plan.gear?.[id] ?? '' };
  });
}

// Your own note on a slot, as a new plan. An empty note removes it; an id that is not a slot changes nothing.
export function withSlotNote(plan: Plan, id: string, text: string): Plan {
  if (!Object.prototype.hasOwnProperty.call(SLOT_LABELS, id)) return plan;
  const gear = { ...(plan.gear ?? {}) };
  if (cleanNote(text)) gear[id] = text.slice(0, NOTE_MAX);
  else delete gear[id];
  const next: Plan = { ...plan, gear };
  if (!Object.keys(gear).length) delete next.gear;
  return next;
}
