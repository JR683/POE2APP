// SK1b: pick your own skill and support gems; saved per class, every tab updates.
import { useEffect, useState } from 'react';
import { MAX_SUPPORTS, activeChoices, addSetup, charKey, defaultLevel, loadManual, onManualChange, removeSetup, saveManual, setLevel, setMain, supportChoices, toggleSupport } from './manualSkills';
import type { ManualSetup } from './manualSkills';
import { loadGemSet } from './offence/gemLoader';
import type { GemSet } from './offence/gemLoader';

export interface PickWho { className: string; ascendancy: string; level: number }
export interface PickerProps { character: PickWho | null; set?: GemSet | null; initial?: ManualSetup[]; query?: string; open?: string | null }

export default function ManualSkillPicker({ character, set: given, initial, query: q0 = '', open: o0 = null }: PickerProps) {
  const [loaded, setLoaded] = useState<GemSet | null>(null);
  const set = given ?? loaded;
  const [list, setList] = useState<ManualSetup[]>(() => initial ?? loadManual(character));
  const [query, setQuery] = useState(q0);
  const [open, setOpen] = useState<string | null>(o0);
  const [supQ, setSupQ] = useState('');
  const key = character ? charKey(character) : '';
  useEffect(() => {
    if (given) return;
    let live = true;
    loadGemSet().then((s) => { if (live) setLoaded(s); }).catch(() => undefined);
    return () => { live = false; };
  }, [given]);
  useEffect(() => onManualChange(() => setList(loadManual(character))), [key]);
  if (!character) return <p className="soon">Import a character first.</p>;
  const save = (next: ManualSetup[]) => setList(saveManual(character, next));
  const found = query.trim() ? activeChoices(set, query, 10).filter((g) => !list.some((m) => m.skill === g.name)) : [];
  const add = (name: string) => {
    save(addSetup(list, name, defaultLevel(character.level)));
    setQuery('');
    setOpen(name);
  };
  return (
    <div className="sk">
      <p className="sk-lead">Pick skill gems Path of Building does not know yet (like Charged Slash) and their supports. They are saved in this browser for your {character.className || 'character'} and show on Offence and Recommendations.</p>
      {set ? null : <p className="soon">Loading the gem data...</p>}
      <div className="sk-bar">
        <input className="gm-in" type="search" aria-label="Find a skill gem" placeholder="Add a skill gem: name or tag" value={query} onChange={(e) => setQuery(e.target.value)} />
        {list.length ? <button type="button" className="off-btn quiet" onClick={() => save([])}>Clear all</button> : null}
      </div>
      {found.length ? (
        <div className="sk-found">
          {found.map((g) => <button key={g.name} type="button" className="chip" onClick={() => add(g.name)}>+ {g.name}</button>)}
        </div>
      ) : query.trim() && set ? <p className="soon">No skill gem matches.</p> : null}
      {list.map((m) => (
        <div key={m.skill} className={m.main ? 'sk-row sk-main' : 'sk-row'}>
          <div className="sk-bar">
            <b>{m.skill}</b>
            <label>Level <input className="sk-lv" type="number" min={1} max={40} value={m.level} onChange={(e) => save(setLevel(list, m.skill, Number(e.target.value)))} /></label>
            <label><input type="radio" name="sk-main" checked={m.main} onChange={() => save(setMain(list, m.skill))} /> Main skill</label>
            <button type="button" className="off-btn quiet" aria-expanded={open === m.skill} onClick={() => setOpen(open === m.skill ? null : m.skill)}>Supports {m.supports.length}/{MAX_SUPPORTS}</button>
            <button type="button" className="off-btn quiet" onClick={() => save(removeSetup(list, m.skill))}>Remove</button>
          </div>
          <div className="sk-sups">
            {m.supports.length ? m.supports.map((s) => <button key={s} type="button" className="chip on" title="Unlink this support" onClick={() => save(toggleSupport(list, m.skill, s))}>{s} x</button>) : <small className="muted">No supports linked.</small>}
          </div>
          {open === m.skill ? (
            <div className="sk-pick">
              <input className="gm-in" type="search" aria-label="Find a support gem" placeholder="Find a support (fitting ones first)" value={supQ} onChange={(e) => setSupQ(e.target.value)} />
              {m.supports.length >= MAX_SUPPORTS ? <p className="soon">5 supports linked; unlink one to add another.</p> : (
                <div className="sk-found">
                  {supportChoices(set, m.skill, m.supports, supQ, 14).map((s) => (
                    <button key={s.name} type="button" className={s.fits ? 'chip' : 'chip sk-nofit'} title={s.fits ? 'Fits this skill' : 'Does not fit this skill'} onClick={() => save(toggleSupport(list, m.skill, s.name))}>+ {s.name}</button>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
