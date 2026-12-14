// P10b: the inside of the "Gear notes in the file" card on the Build Planner page: what each slot's note will say in the game, your own notes, and the description.
import { useState } from 'react';
import { NOTE_MAX, weaponsMissing, withAlsoUses, withWorn } from './buildFileLib';
import type { Plan } from './buildFileLib';
import { gearRows, withSlotNote } from './gearRows';
import type { GearBlock } from './gearBlocks';
import ItemIcon, { useBaseClasses, useIconIndex } from './ItemIcon';
import { classOf, uniqueTag } from './iconsLib';
import { SkillIcon, SupportChip } from './SkillIcon';
import type { IconIndex } from './iconsLib';
import type { GearItem } from './gear';
import { ItemFull, fullItem, gearFor } from './GearFull';
import type { FullItem } from './GearFull';
import type { PlanGame } from './offence/planSkillsView';

// GN1: one item as a block: its name and base, its own short lines, then each skill it grants, indented, with that skill's supports as chips on the row below.
export function GearItemBlock({ b, icons = null, classes = {}, full = null }: { b: GearBlock; icons?: IconIndex | null; classes?: Record<string, string>; full?: FullItem | null }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="gn-item">
      <div className="gn-head"><ItemIcon name={b.name} base={b.base} unique={b.unique} itemClass={classOf(classes, b.base, b.name)} index={icons} size="md" onBroken={() => setBroken(true)} /><b>{b.name}</b>{b.base && b.base !== b.name ? <span className="gn-base">{b.base}</span> : null}{uniqueTag(icons, b.name, b.unique, broken) ? <span className="chip gn-rar">Unique</span> : null}</div>
      {full ? <ItemFull f={full} /> : b.lines.map((l, i) => <p className="gn-line" key={i}>{l}</p>)}
      {b.skills.map((s, i) => (
        <div className="gn-skill" key={i}>
          <div className="gn-sline"><SkillIcon name={s.name} index={icons} /><span className="gn-sname">{s.name}</span></div>
          <div className="gn-sups" aria-label={`Supports of ${s.name}`}>{s.supports.length ? s.supports.map((x, j) => <SupportChip key={j} name={x} index={icons} />) : <span className="gn-none">no supports</span>}</div>
        </div>
      ))}
    </div>
  );
}

export default function GearNotes({ plan, onChange, initialEdit = '', gear, game = null }: { plan: Plan; onChange: (next: Plan) => void; initialEdit?: string; gear?: GearItem[]; game?: PlanGame | null }) {
  const [edit, setEdit] = useState(initialEdit);
  const icons = useIconIndex();
  const classes = useBaseClasses();
  const full = (b: GearBlock): FullItem | null => {
    const g = gearFor(gear, b.name, b.base);
    return g ? fullItem(g, game?.bases ?? [], game?.index?.counts.weapons ? game.pack : null) : null;
  };
  const oldPlan = plan.left.some((l) => l.from !== 'the game' && !l.slot);
  return (
    <>
      <h3>Gear notes in the file <span className="cf cf-community-tested">GGG slot hints</span></h3>
      <p className="def-sub">Shown in the game when you hover the Build Planner marker on that inventory slot. An item that grants a skill is a title with each skill under it and that skill's support gems under it; every other worn item shows its name, base and a short line of what it gives. You can add your own note to any slot.</p>
      <div className="table-wrap">
        <table className="def-t plan-skills">
          <thead><tr><th>Slot</th><th>Note in the file</th></tr></thead>
          <tbody>
            {gearRows(plan).map((r) => (
              <tr key={r.id}>
                <td><b>{r.label}</b><small className="muted"> {r.id}</small><small className="plan-sup">{r.sub}</small></td>
                <td>
                  {r.blocks.map((b, i) => <GearItemBlock key={i} b={b} icons={icons} classes={classes} full={full(b)} />)}
                  {edit === r.id ? (
                    <span className="plan-edit">
                      <input aria-label={`Note for ${r.label}`} value={r.mine} maxLength={NOTE_MAX} autoFocus onChange={(e) => onChange(withSlotNote(plan, r.id, e.target.value))} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setEdit(''); }} />
                      <button type="button" className="plan-add" onClick={() => setEdit('')}>Done</button>
                    </span>
                  ) : r.mine ? <button type="button" className="plan-note" onClick={() => setEdit(r.id)}>Your note: {r.mine}</button>
                    : <button type="button" className="plan-add" onClick={() => setEdit(r.id)}>{r.blocks.length ? '+ add to this note' : '+ note for this slot'}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {oldPlan ? <p className="def-hint">Some item skills in this plan have no slot, because it was made before slots were kept. Import your character again on the Character page, then press Start again from my character.</p> : null}
      {weaponsMissing(plan, gear) ? <p className="def-hint">Your import has weapons that this plan does not hold yet. <button type="button" className="plan-add" onClick={() => onChange(withWorn(plan, gear))}>Add my weapons to the notes</button> Your own notes stay as they are.</p> : null}
      {plan.worn === undefined ? <p className="def-hint">The other slots show your worn items (name, base and two short lines) once you press Start again from my character; that needs a character imported with 0.21.22 or later.</p> : null}
      <p className="def-hint">Slot ids: GGG's docs show Weapon1, Helm1, BodyArmour1, Gloves1, Boots1, Belt1, Ring1, Ring2 and Amulet1. Weapon2 for the swap weapon set (and Flask1 and Charm1) comes from another tool's game-tested files, not from GGG's docs, so check it once in game. There is no off hand slot: a shield goes on Weapon1 or Weapon2 with the weapon of its set. Two items on one slot share one entry.</p>
      <h4 className="item-group">Description in the file</h4>
      <p className="gear-desc">{withAlsoUses(plan)}</p>
      <p className="def-hint">The description is plain text. The slot notes use GGG's colour tags, one line each: the item in silver with its base in grey, each skill in gold, its supports in grey. Worn-item lines are a snapshot of what you wore at import, not advice.</p>
    </>
  );
}
