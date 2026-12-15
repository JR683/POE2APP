// P11b: the Node Advisor card under the Passive tree map. Everything it ranks comes from adviceFor (advisorView.ts), the
// Offence tab's own maths; "Save to plan" adds the path and its note to the saved Build Planner plan, so Export .build has the note.
import { useEffect, useMemo, useState } from 'react';
import { CONF_LABEL } from '../defenceUi';
import { loadPlan, savePlan } from '../planStore';
import type { Character, Store } from '../pobImport';
import type { TreeData } from '../treeDataLib';
import { addAdviceToPlan, adviceFor, loadAdvisorGame } from './advisorView';
import type { AdvisorGame, AdvisorIn } from './advisorView';
import type { AdvisorSort } from './nodeAdvisor';
import { kindName } from './treeLib';

export const ADVISOR_BUDGETS = [3, 5, 8];
export const ADVISOR_SHOWN = 10;
const SORTS: [AdvisorSort, string][] = [['perPoint', 'Per point'], ['gain', 'Total gain'], ['defence', 'Max hit']]; // H6
const pct = (v: number): string => (v < 0 ? '-' : '+') + Math.abs(v).toFixed(1) + '%';

interface Props { character: Character; tree: TreeData; onFocus: (id: number) => void; game?: AdvisorGame; given?: AdvisorIn; store?: Store | null }
export default function NodeAdvisorCard({ character, tree, onFocus, game, given, store }: Props) {
  const [g, setG] = useState<AdvisorGame | null>(game ?? null);
  const [budget, setBudget] = useState(5);
  const [sort, setSort] = useState<AdvisorSort>('perPoint');
  const [msg, setMsg] = useState<Record<number, string>>({});
  useEffect(() => {
    if (game) return;
    let live = true;
    loadAdvisorGame().then((d) => { if (live) setG(d); });
    return () => { live = false; };
  }, [game]);
  const r = useMemo(() => (g ? adviceFor(character, tree, g, { maxPoints: budget, sort }, given) : null), [g, character, tree, budget, sort, given]);
  const head = (
    <div className="sup-top">
      <h3>Node Advisor</h3>
      <span className="cf cf-unverified">{CONF_LABEL.unverified}</span>
    </div>
  );
  if (!r) return <section className="card def-card adv-card">{head}<p className="def-hint">Loading the game data{'\u2026'}</p></section>;
  const a = r.advice;
  const why: Record<string, string> = {
    'no-tree': 'Import your character again to see its passive tree.',
    'no-table': 'The line templates (gems/mod-lines.json) could not be loaded, so the tree lines are not read.',
    'no-skill': 'No main skill is worked out here, so nodes cannot be ranked by damage. Pick a skill the app works out in Show skill on the Offence tab.',
    'no-damage': 'The main skill does no damage a second here, so there is nothing to rank by.',
  };
  if (a.status !== 'ok') return <section className="card def-card adv-card">{head}<p className="def-hint">{why[a.status]}</p></section>;
  const good = a.candidates.filter((c) => c.gain >= 0.05 || (c.defGain ?? 0) >= 0.05);
  const shown = good.slice(0, ADVISOR_SHOWN);
  const save = (id: number): void => {
    const c = a.candidates.find((x) => x.id === id);
    const plan = loadPlan(store);
    const next = plan && c ? addAdviceToPlan(plan, tree, c) : null;
    let text = 'Open Build Planner to create a plan first.';
    if (plan && !next) text = 'The saved tree has no passive ids yet, so the plan cannot take this path.';
    else if (next) text = savePlan(next, store) ? 'Saved to Build Planner plan - Export .build has the note.' : 'This browser would not save the plan.';
    setMsg({ ...msg, [id]: text });
  };
  return (
    <section className="card def-card adv-card">
      {head}
      <p className="def-hint">Notables and keystones you can reach, ranked by the damage a second they add to {r.skill || 'your main skill'} (one enemy), from the lines the app reads.</p>
      {r.why ? <p className="def-hint src-note">{r.why}</p> : null}
      <div className="adv-tools">
        <div className="seg small" role="group" aria-label="Points to spend">
          {ADVISOR_BUDGETS.map((b) => <button key={b} type="button" className={b === budget ? 'seg-btn on' : 'seg-btn'} aria-pressed={b === budget} onClick={() => setBudget(b)}>{b} points</button>)}
        </div>
        <div className="seg small" role="group" aria-label="Rank by">
          {SORTS.map(([k, label]) => <button key={k} type="button" className={k === sort ? 'seg-btn on' : 'seg-btn'} aria-pressed={k === sort} onClick={() => setSort(k)}>{label}</button>)}
        </div>
      </div>
      {shown.length ? (
        <div className="table-wrap">
          <table className="sup-t dx-stack">
            <thead><tr><th>Node</th><th>Points</th><th>Damage a second</th><th>Per point</th><th>Max hit</th><th /></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td data-l="Node">
                    <button type="button" className="adv-node" onClick={() => onFocus(c.id)}><b>{c.name}</b></button> <small>{kindName(c.kind)}</small>
                    <small>{c.reason}</small>
                    {c.defLines?.length ? <small className="fx">Defence: {c.defLines.join('; ')}</small> : null}
                    {c.uncounted.length ? <small className="fx nc">Not counted: {c.uncounted.map((u) => u.line + ' (' + u.why + ')').join('; ')}</small> : null}
                    {msg[c.id] ? <small className="adv-msg" role="status">{msg[c.id]}</small> : null}
                  </td>
                  <td data-l="Points">{c.points} pt{c.points === 1 ? '' : 's'}</td>
                  <td data-l="Damage a second">{pct(c.gain)}</td>
                  <td data-l="Per point">{pct(c.perPoint)}/pt</td>
                  <td data-l="Max hit">{typeof c.defGain === 'number' ? pct(c.defGain) + ' ' + (c.defType ?? '') : '-'}</td>
                  <td><button type="button" className="seg-btn" onClick={() => save(c.id)}>Save to plan</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="def-hint">No notable or keystone within {budget} points adds damage a second that the app can read.</p>}
      {a.candidates.length > shown.length ? <p className="def-hint">{a.candidates.length - shown.length} more in reach add less, or nothing the app can read.</p> : null}
      <p className="def-hint">Same maths as the Offence tab, with condition ticks from there. Max hit is the biggest change in a max hit on the Defence tab, from the Armour applies to and damage taken as lines; ascendancy nodes are not included. Click a name to find it on the map.</p>
    </section>
  );
}
