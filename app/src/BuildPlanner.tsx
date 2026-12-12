// P09b: the Build Planner page. A plan made from the imported character, kept in this browser, with notes and an Export .build button.
import { useEffect, useMemo, useState } from 'react';
import type { Character } from './pobImport';
import { NOTE_MAX, buildFileText, lostNodes, missingWords, parseBuildFile, planFromCharacter } from './buildFileLib';
import type { Plan } from './buildFileLib';
import { filePreview, importMessage, loadPlan, passiveGroups, planCounts, planFileName, savePlan, withName, withPassiveNote, withSkillNote } from './planStore';
import { parseTree } from './treeDataLib';
import type { TreeData } from './treeDataLib';
import { treeFileUrl } from './tree/treeLib';
import BuildBanner from './BuildBanner';
import GearNotes from './GearNotes';
import { useIconIndex } from './ItemIcon';
import { SkillRow, usePlanGame } from './PlanSkills';
import { planSkillsView } from './offence/planSkillsView';
import { buildModPool } from './offence/modPool';
import { loadPick } from './offence/enemyPick';
import type { PlanGame } from './offence/planSkillsView';

const SUB = "A plan from your imported character, kept in this browser. Export it as a .build file for the game's own Build Planner.";
export type PlanTree = TreeData | 'loading' | 'missing';

async function fetchPlanTree(): Promise<TreeData | null> {
  try {
    const res = await fetch(treeFileUrl('tree.json', ''), { cache: 'no-cache' });
    return res.ok ? parseTree(await res.text()) : null;
  } catch {
    return null;
  }
}

// The browser saves the text as a file (a download); nothing is sent anywhere.
function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

// G1b: the Skill & Supports browser card (mockups GEMS-G-A and GEMS-G-C) sits under the plan.
import GemBrowser from './GemBrowser';
import { PlanLink } from './planGems';

export default function BuildPlanner({ character }: { character: Character | null }) {
  const [tree, setTree] = useState<PlanTree>('loading');
  useEffect(() => {
    let live = true;
    fetchPlanTree().then((t) => { if (live) setTree(t ?? 'missing'); });
    return () => { live = false; };
  }, []);
  const game = usePlanGame();
  const [round, setRound] = useState(0);
  const link = { load: () => loadPlan(), save: (p: Plan) => { const ok = savePlan(p); setRound(round + 1); return ok; } };
  return (
    <>
      <PlannerBody key={round} character={character} tree={tree} initialPlan={loadPlan()} game={game} />
      <div className="def plan gm-plan"><PlanLink.Provider value={link}><GemBrowser gems={game?.gems ?? null} /></PlanLink.Provider></div>
    </>
  );
}

const MAX_FILE = 1000000; // a .build file is a few KB; anything bigger is not one

function NoteEdit({ label, value, onChange, onDone }: { label: string; value: string; onChange: (v: string) => void; onDone: () => void }) {
  return (
    <span className="plan-edit">
      <input aria-label={label} value={value} maxLength={NOTE_MAX} autoFocus onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') onDone(); }} />
      <button type="button" className="plan-add" onClick={onDone}>Done</button>
    </span>
  );
}

export function PlannerBody({ character, tree, initialPlan, initialEdit = '', game = null }: { character: Character | null; tree: PlanTree; initialPlan: Plan | null; initialEdit?: string; game?: PlanGame | null }) {
  const [plan, setPlan] = useState<Plan | null>(initialPlan);
  const [made, setMade] = useState<string | null>(null);
  const [edit, setEdit] = useState(initialEdit);
  const [again, setAgain] = useState(false);
  const [saved, setSaved] = useState(true);
  const [report, setReport] = useState('');
  const icons = useIconIndex();
  const fresh = useMemo(() => (character && typeof tree === 'object' ? planFromCharacter(character, tree) : null), [character, tree]);
  const change = (next: Plan) => { setPlan(next); setSaved(savePlan(next)); };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE) { setReport('That file is too big to be a .build file.'); return; }
    const r = parseBuildFile(await file.text(), typeof tree === 'object' && tree.nodes.some((n) => n[8]) ? tree : null);
    if (r.plan) { change(r.plan); setEdit(''); setAgain(false); setMade(null); }
    setReport(importMessage(r));
  };
  const importer = <label className="off-btn quiet plan-file">Import .build<input type="file" accept=".build,.json,application/json" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>;
  const reportLine = report ? <p className="def-hint" role="status">{report}</p> : null;
  const note = (text: string) => <div className="def plan"><section className="card def-card"><h2>Build Planner</h2><p className="soon">{text}</p><div className="plan-bar">{importer}</div>{reportLine}</section></div>;
  const start = () => {
    if (!fresh?.plan) return;
    change(fresh.plan);
    setMade(fresh.warnings.join(' '));
    setAgain(false);
    setEdit('');
  };
  const counts = plan ? planCounts(plan) : null;
  const addNote = (key: string, label: string, text: string, set: (v: string) => void) =>
    edit === key ? <NoteEdit label={label} value={text} onChange={set} onDone={() => setEdit('')} />
      : text ? <button type="button" className="plan-note" onClick={() => setEdit(key)}>{'✎'} {text}</button>
        : <button type="button" className="plan-add" onClick={() => setEdit(key)}>+ note</button>;

  if (!plan) {
    if (!character) return note('Import your character on the Character page, then make a plan from it here.');
    if (tree === 'loading') return note('Loading the passive tree…');
    if (tree === 'missing') return note('The passive tree data is not here yet. It comes with the next game data update.');
    return (
      <div className="def plan"><section className="card def-card">
        <h2>Build Planner</h2>
        <p className="def-sub">{SUB}</p>
        <BuildBanner character={character} />
        {fresh?.problem ? <p className="def-hint">{fresh.problem}</p> : null}
        <div className="plan-bar"><button type="button" className="off-btn" disabled={!fresh?.plan} onClick={start}>Make a plan from my character</button>{importer}</div>
        {reportLine}
      </section></div>
    );
  }
  const c = counts as NonNullable<typeof counts>;
  const groups = passiveGroups(plan).filter((g) => g.items.length);
  const cls = game?.bases.find((b) => b.name === character?.offence?.weapon?.base)?.itemClass ?? null; // HIT3: lines that depend on the weapon
  const pool = game ? buildModPool({ ...(character ?? {}), weaponClass: cls }, game.tree ?? null, game.mods ?? null) : null;
  const extra = pool ? { pool, pick: loadPick(), level: character?.level } : undefined;
  const views = planSkillsView(plan.skills, character?.offence, game, extra);
  const patchNote = typeof tree === 'object' && plan.patch && tree.patch !== 'unknown' && tree.patch !== plan.patch ? ` The tree is now patch ${tree.patch}; start again from your character to use it.` : '';
  return (
    <div className="def plan">
      <section className="card def-card">
        <h2>Build Planner</h2>
        <p className="def-sub">{SUB}</p>
        <div className="plan-bar">
          <label className="plan-name">Plan name <input value={plan.name} maxLength={80} onChange={(e) => change(withName(plan, e.target.value))} /></label>
          <button type="button" className="off-btn" onClick={() => download(planFileName(plan), buildFileText(plan))}>Export .build</button>
          <button type="button" className="off-btn" disabled={!fresh?.plan} onClick={() => (again || c.notes === 0 ? start() : setAgain(true))}>{again ? 'Press again to drop your notes' : 'Start again from my character'}</button>
          {importer}
        </div>
        <BuildBanner character={character} />
        {made ? <p className="def-hint">{made}</p> : null}
        {reportLine}
        {saved ? null : <p className="def-hint">This browser would not save the plan. Export it before you leave the page.</p>}
        <div className="tiles plan-tiles">
          <div className="tile"><div className="k">Passive points</div><div className="big">{c.points}</div><small>{c.notables} notables, {c.small + c.attributes} small and attribute</small></div>
          <div className="tile"><div className="k">Ascendancy</div><div className="big">{c.ascendancy}</div><small>{plan.description.split(',')[0].slice(0, 40)}</small></div>
          <div className="tile"><div className="k">Skills in the file</div><div className="big">{c.skills}</div><small>with {c.supports} supports</small></div>
          <div className="tile"><div className="k">Your notes</div><div className="big">{c.notes}</div><small>shown when you hover in game</small></div>
        </div>
      </section>
      <div className="def-grid plan-stack">
        <section className="card def-card">
          <h3>Passives <small className="muted">{plan.passives.length} in the file</small></h3>
          {groups.map((g) => (
            <div className="plan-group" key={g.key}>
              <h4>{g.title} <small>{g.items.length}</small></h4>
              <ul className="plan-list">
                {g.items.map((p) => <li key={p.id}><span>{p.name}</span>{addNote(`p:${p.id}`, `Note for ${p.name}`, p.note, (v) => change(withPassiveNote(plan, p.id, v)))}</li>)}
              </ul>
            </div>
          ))}
          <p className="def-hint">Small passives and attribute picks are in the file too ({c.small + c.attributes}). The game has no field for the attribute you pick, so the file says it in the hover note (for example Take Strength here.).{plan.missing ? ` ${missingWords(character && typeof tree === 'object' ? lostNodes(character, tree) : [], plan.missing, character?.treeVersion, plan.patch)}` : ''}</p>
        </section>
        <section className="card def-card">
          <h3>Skills</h3>
          {plan.skills.length === 0 && plan.left.length === 0 ? <p className="def-hint">No skills in this plan. Import your character again on the Character page to bring its gem skills in.</p> : (
            <div className="table-wrap">
              <table className="def-t plan-skills">
                <thead><tr><th>Skill gem and supports</th><th className="r">Level</th></tr></thead>
                <tbody>
                  {plan.skills.map((s) => (
                    <tr key={s.id}><td><SkillRow s={s} v={views.get(s.id) ?? null} index={icons} note={addNote(`s:${s.id}`, `Note for ${s.name}`, s.note, (v) => change(withSkillNote(plan, s.id, v)))} /></td><td className="r">{s.level || '–'}</td></tr>
                  ))}
                  {plan.left.map((g) => (
                    <tr key={g.name} className="plan-off"><td><b>{g.name}</b><small className="muted"> from {g.from}, not in the file</small></td><td className="r">{'–'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="def-hint">Skills from items or the game are not gems, so the game's Build Planner cannot show them.</p>
        </section>
      </div>
      <section className="card def-card">
        <h3>The .build file</h3>
        <dl className="kv kvr">
          <dt>File name</dt><dd>{planFileName(plan)}</dd>
          <dt>Inside</dt><dd>{plan.passives.length} passives, {c.skills} skills, {c.notes} notes</dd>
          <dt>Tree</dt><dd>{plan.patch ? `patch ${plan.patch}` : 'patch not known'}, from GGG's official export</dd>
        </dl>
        <ol className="plan-steps">
          <li>Press <b>Export .build</b>. Your browser saves the file.</li>
          <li>Move it into <code>Documents\My Games\Path of Exile 2\BuildPlanner</code>.</li>
          <li>In the game, open the Build Planner: the game finds the file by itself.</li>
        </ol>
        <p className="def-hint">Not in the file yet: level stages and weapon-set passives. Gear notes are in the file (next card).{patchNote}</p>
        <details className="maths"><summary>Show the file</summary><div className="maths-body"><pre className="plan-json">{filePreview(plan)}</pre></div></details>
      </section>
      <section className="card def-card">
        <GearNotes plan={plan} onChange={change} gear={character?.gear} game={game} />
      </section>
    </div>
  );
}
