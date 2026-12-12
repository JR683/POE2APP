// G2b: the supports that fit a skill with their change on one enemy and a pack (mockup GEMS-G-C), and the setup compare (mockup GEMS-G-B).
// The numbers come from app/src/offence/gemCompare.ts (G2a), the Offence use model with gems only. Nothing here is saved yet (G3).
import { useState } from 'react';
import type { GemSet } from './offence/gemLoader';
import type { FitRow } from './offence/gemLibrary';
import { compareSetups, supportGains } from './offence/gemCompare';
import type { SetupView } from './offence/gemCompare';

export interface CompareStart { level?: number; setups?: string[][] }
const MAX_SETUPS = 3;
const MAX_SUPPORTS = 5;
const tone = (d: number | null): string => (d === null || d === 0 ? 'gm-mut' : d > 0 ? 'gm-good' : 'gm-bad');

function SetupCard({ v, have, options, onAdd, onDrop, onRemove }: { v: SetupView; have: string[]; options: string[]; onAdd: (s: string) => void; onDrop: (s: string) => void; onRemove?: () => void }) {
  const free = options.filter((o) => !have.includes(o));
  return (
    <section className="card def-card gm-setup">
      <h3>{v.label}{onRemove ? <button type="button" className="gm-x" onClick={onRemove}>Remove</button> : null}</h3>
      <div className="gm-slot gm-skill"><b>{v.skill}</b><span className="gm-mut">level {v.level}</span></div>
      {have.map((s, i) => <div className="gm-slot" key={s}><b>{s}</b><span className="gm-mut">slot {i + 1}</span><button type="button" className="gm-x" aria-label={`Take out ${s}`} onClick={() => onDrop(s)}>x</button></div>)}
      {have.length < MAX_SUPPORTS ? (
        <select className="gm-in gm-pick" aria-label={`Add a support to ${v.label}`} value="" onChange={(e) => { if (e.target.value) onAdd(e.target.value); }}>
          <option value="">Add a support...</option>
          {free.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : null}
      {v.rows.length ? (
        <table className="gm-t gm-nums"><tbody>{v.rows.map((r) => <tr key={r.label}><td>{r.label}</td><td className="n">{r.value}</td></tr>)}</tbody></table>
      ) : null}
      {v.change ? <p className="def-hint gm-change">{v.change}</p> : null}
      {v.note ? <p className="def-hint">{v.note}</p> : null}
    </section>
  );
}

// G3: Your setup starts from the skill in your Build Planner plan, and Save to Build Planner puts it in the plan (planGems.ts).
import { useContext } from 'react';
import { PlanLink, setupFromPlan, withSkillSetup } from './planGems';

export default function GemCompare({ gems, skill, fits, start = {} }: { gems: GemSet; skill: string; fits: FitRow[]; start?: CompareStart }) {
  const link = useContext(PlanLink);
  const [from] = useState(() => (link ? { plan: link.load() !== null, setup: setupFromPlan(link.load(), skill) } : null));
  const top = gems.gems?.gems.find((g) => !g.support && g.name === skill)?.maxLevel ?? 20;
  const [level, setLevel] = useState(start.level ?? Math.min(from?.setup?.level || 20, top));
  const [setups, setSetups] = useState<string[][]>(start.setups?.length ? start.setups.slice(0, MAX_SETUPS) : [from?.setup?.supports.slice(0, MAX_SUPPORTS) ?? []]);
  const [saved, setSaved] = useState('');
  const options = fits.filter((f) => f.fits).map((f) => f.name);
  const yours = setups[0];
  const gains = supportGains(gems, skill, level, yours);
  const fit = gains.filter((g) => g.fits);
  const not = gains.filter((g) => !g.fits);
  const view = compareSetups(gems, setups.map((s, i) => ({ skill, level, supports: s, label: i === 0 ? 'Your setup' : `Setup ${i + 1}` })));
  const put = (i: number, list: string[]): void => setSetups(setups.map((s, j) => (j === i ? list : s)));
  const add = (i: number, name: string): void => {
    if (!setups[i].includes(name) && setups[i].length < MAX_SUPPORTS) put(i, [...setups[i], name]);
  };
  const save = (): void => {
    if (!link) return;
    const r = withSkillSetup(link.load(), gems, skill, level, yours);
    setSaved(r.ok && r.plan && !link.save(r.plan) ? 'This browser did not keep the plan (storage is full or blocked), so nothing was saved.' : r.message);
  };
  const fromText = !from ? '' : !from.plan ? 'Make a plan in the Build Planner first: then Save to Build Planner puts this setup in it.'
    : from.setup ? `Your setup is from your plan: level ${from.setup.level}, ${from.setup.supports.length} support${from.setup.supports.length === 1 ? '' : 's'}.` : `${skill} is not in your plan yet: Save to Build Planner adds it.`;
  return (
    <>
      <section className="card def-card">
        <h3>Supports that fit {skill} <span className="gm-mut gm-h3r">{fit.length} fit, {not.length} do not</span></h3>
        <p className="def-hint">The change is against {yours.length ? `your setup (${yours.join(', ')})` : `${skill} alone`}, at level {level}.</p>
        <div className="table-wrap">
          <table className="gm-t">
            <thead><tr><th>Support</th><th>Does</th><th className="n">One enemy</th><th className="n">Pack</th><th></th></tr></thead>
            <tbody>
              {fit.map((r) => (
                <tr key={r.name}>
                  <td><b>{r.name}</b><small className="gm-good">fits</small></td>
                  <td>{r.does || '-'}</td>
                  <td className="n"><span className={tone(r.oneDelta)}>{r.one}</span></td>
                  <td className="n"><span className={tone(r.packDelta)}>{r.pack}</span></td>
                  <td>{yours.includes(r.name) ? <span className="gm-mut">in setup</span> : <button type="button" className="gm-add" disabled={yours.length >= MAX_SUPPORTS} onClick={() => add(0, r.name)}>Add</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {not.length ? (
          <details className="maths"><summary>{not.length} supports do not fit, and why</summary>
            <div className="maths-body">
              <table className="gm-t"><tbody>{not.map((r) => <tr key={r.name} className="gm-dim"><td><b>{r.name}</b><small className="gm-bad">does not fit</small></td><td>{r.why}</td></tr>)}</tbody></table>
            </div>
          </details>
        ) : null}
        <p className="def-hint">Fit comes from the skill types in the gem data. The change is damage a second, gems only, worked out like the Offence tab.</p>
      </section>
      <section className="card def-card gm-compare">
        <h3>Compare setups <span className="gm-mut gm-h3r">gems only</span></h3>
        <p className="def-hint">Compare setups for one skill. Every side is worked out by the same damage engine, one enemy and a pack side by side.</p>
        <div className="gm-assume">{view.assumes}</div>
        <div className="gm-bar-row">
          <label className="gm-lab" htmlFor="gm-level">Skill level</label>
          <input id="gm-level" className="gm-in gm-level" type="number" min={1} max={top} value={level} onChange={(e) => setLevel(Math.min(top, Math.max(1, Math.floor(Number(e.target.value) || 1))))} />
          {setups.length < MAX_SETUPS ? <button type="button" className="off-btn quiet" onClick={() => setSetups([...setups, [...yours]])}>Add a setup</button> : null}
        </div>
        <div className={`gm-row gm-cols gm-cols-${setups.length}`}>
          {view.setups.map((v, i) => (
            <SetupCard key={i} v={v} have={setups[i]} options={options} onAdd={(s) => add(i, s)} onDrop={(s) => put(i, setups[i].filter((x) => x !== s))} onRemove={i > 0 ? () => setSetups(setups.filter((_, j) => j !== i)) : undefined} />
          ))}
        </div>
        {fromText ? <p className="def-hint">{fromText}</p> : null}
        {link ? (
          <div className="off-btns gm-btns">
            <button type="button" className="off-btn" onClick={save}>Save to Build Planner</button>
            <span className="def-hint">Saves Your setup (skill, level and supports) in your plan and its .build file.</span>
          </div>
        ) : <p className="def-hint">Open this in the Build Planner to save a setup to your plan.</p>}
        {saved ? <p className="gm-saved" role="status">{saved}</p> : null}
      </section>
    </>
  );
}
