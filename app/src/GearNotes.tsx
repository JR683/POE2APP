// P10b: the inside of the "Gear notes in the file" card on the Build Planner page: what each slot's note will say in the game, your own notes, and the description.
import { useState } from 'react';
import { NOTE_MAX, withAlsoUses } from './buildFileLib';
import type { Plan } from './buildFileLib';
import { gearRows, withSlotNote } from './gearRows';

export default function GearNotes({ plan, onChange, initialEdit = '' }: { plan: Plan; onChange: (next: Plan) => void; initialEdit?: string }) {
  const [edit, setEdit] = useState(initialEdit);
  const oldPlan = plan.left.some((l) => l.from !== 'the game' && !l.slot);
  return (
    <>
      <h3>Gear notes in the file <span className="cf cf-community-tested">GGG slot hints</span></h3>
      <p className="def-sub">Shown in the game when you hover the Build Planner marker on that inventory slot. An item that grants a skill gets a note on its slot by itself; you can add your own to any slot.</p>
      <div className="table-wrap">
        <table className="def-t plan-skills">
          <thead><tr><th>Slot</th><th>Note in the file</th></tr></thead>
          <tbody>
            {gearRows(plan).map((r) => (
              <tr key={r.id}>
                <td><b>{r.label}</b><small className="muted"> {r.id}</small><small className="plan-sup">{r.sub}</small></td>
                <td>
                  {r.lines.map((l, i) => <span className="gear-line" key={i}>{l}</span>)}
                  {edit === r.id ? (
                    <span className="plan-edit">
                      <input aria-label={`Note for ${r.label}`} value={r.mine} maxLength={NOTE_MAX} autoFocus onChange={(e) => onChange(withSlotNote(plan, r.id, e.target.value))} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setEdit(''); }} />
                      <button type="button" className="plan-add" onClick={() => setEdit('')}>Done</button>
                    </span>
                  ) : r.mine ? <button type="button" className="plan-note" onClick={() => setEdit(r.id)}>Your note: {r.mine}</button>
                    : <button type="button" className="plan-add" onClick={() => setEdit(r.id)}>{r.lines.length ? '+ add to this note' : '+ note for this slot'}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {oldPlan ? <p className="def-hint">Some item skills in this plan have no slot, because it was made before slots were kept. Import your character again on the Character page, then press Start again from my character.</p> : null}
      <p className="def-hint">Slot ids: GGG's docs show Weapon1, Helm1, BodyArmour1, Gloves1, Boots1, Belt1, Ring1, Ring2 and Amulet1. Weapon2 for the swap weapon set (and Flask1 and Charm1) comes from another tool's game-tested files, not from GGG's docs, so check it once in game. There is no off hand slot: a shield goes on Weapon1 or Weapon2 with the weapon of its set. Two items on one slot share one entry.</p>
      <h4 className="item-group">Description in the file</h4>
      <p className="gear-desc">{withAlsoUses(plan)}</p>
      <p className="def-hint">The description is plain text. Colour tags work only in the slot, passive and gem notes (the game shows the item names in silver there), so this page shows those notes as plain text.</p>
    </>
  );
}
