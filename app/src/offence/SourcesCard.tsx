// O7b: the "Where the damage comes from" card on the Offence tab (approved: O7-B's split bar, then O7-A's sources table, one card).
// Everything it shows comes from buildSourcesView (sourcesView.ts). Condition ticks are saved in this browser only.
import { useState } from 'react';
import type { ModTable } from '../modLinesLib';
import type { TreeData } from '../treeDataLib';
import type { GemSet } from './gemLoader';
import { buildModPool, loadTicks, saveTicks } from './modPool';
import type { PoolInput } from './modPool';
import { mainSkillUse } from './skillMaths';
import type { Offence } from './skills';
import { buildSourcesView } from './sourcesView';
import { DEFAULT_PACK } from './useModel';

interface Props { character: PoolInput & { offence?: Offence }; set: GemSet | null | undefined; tree: TreeData | null | undefined; table: ModTable | null | undefined; initialTicks?: string[] }
export default function SourcesCard({ character, set, tree, table, initialTicks }: Props) {
  const [ticked, setTicked] = useState<string[]>(() => initialTicks ?? loadTicks());
  const a = { pack: DEFAULT_PACK, allProjectilesHit: false };
  const pool = buildModPool(character, tree ?? null, table ?? null);
  const v = buildSourcesView(mainSkillUse(character.offence, set, a), set, pool, ticked, a);
  if (!v.show) return null;
  const flip = (line: string): void => {
    const next = ticked.includes(line) ? ticked.filter((x) => x !== line) : [...ticked, line];
    setTicked(next);
    saveTicks(next);
  };
  const cols = (r: typeof v.total) => <><td>{r.inc}</td><td>{r.more}</td><td>{r.speed}</td></>;
  return (
    <section className="card def-card src-card">
      <div className="sup-top">
        <h3>Where the damage comes from</h3>
        <span className="cf cf-unverified">{v.chip}</span>
      </div>
      <p className="def-hint">{v.sub}</p>
      {v.bar.length ? (
        <>
          <div className="src-bar">{v.bar.map((b) => <i key={b.tone} className={`src-${b.tone}`} style={{ width: `${b.width}%` }} />)}</div>
          <div className="src-leg">{v.bar.map((b) => <span key={b.tone} className={`src-${b.tone}`}>{b.label}</span>)}</div>
        </>
      ) : null}
      <div className="table-wrap">
        <table className="sup-t src-t">
          <thead><tr><th>Source</th><th>Increased</th><th>More / less</th><th>Speed and base</th></tr></thead>
          <tbody>
            {v.rows.map((r) => <tr key={r.source}><td><b>{r.source}</b><small>{r.sub}</small></td>{cols(r)}</tr>)}
            <tr className="tot"><td>Total</td>{cols(v.total)}</tr>
          </tbody>
        </table>
      </div>
      {v.conditions.length ? (
        <div className="src-cond">
          <p><b className="sup-nc">Conditions are off by default:</b> tick the lines that are true for you (saved on this device).</p>
          <ul>
            {v.conditions.map((c) => (
              <li key={c.line}><label><input type="checkbox" checked={c.on} onChange={() => flip(c.line)} /> {c.line} <small>{c.from}</small></label></li>
            ))}
          </ul>
        </div>
      ) : null}
      {v.unknown.length ? (
        <div className="src-unk">
          <p><b>Not understood yet ({v.unknown.length}):</b> shown by name so nothing hides; they are not counted.</p>
          <ul>{v.unknown.map((u) => <li key={u}>{u}</li>)}</ul>
        </div>
      ) : null}
      {v.later ? <p className="def-hint"><b>Read but not in the maths yet:</b> {v.later}</p> : null}
      {v.notes.map((n) => <p className="def-hint src-note" key={n}>{n}</p>)}
      <p className="def-hint">{v.hit[0]}{v.hit[1] ? <b className="src-hit">{v.hit[1]}</b> : null}{v.hit[2]}</p>
    </section>
  );
}
