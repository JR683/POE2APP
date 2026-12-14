// O7b: the "Where the damage comes from" card on the Offence tab (approved: O7-B's split bar, then O7-A's sources table, one card).
// Everything it shows comes from buildSourcesView (sourcesView.ts). Condition ticks are saved in this browser only.
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ModTable } from '../modLinesLib';
import type { TreeData } from '../treeDataLib';
import type { GemSet } from './gemLoader';
import { buildModPool, loadTicks, saveTicks } from './modPool';
import type { PoolInput } from './modPool';
import type { SkillData } from '../skillDataLib';
import { damageUse } from './skillMaths';
import type { WeaponStats } from './weapon';
import type { Offence } from './skills';
import { buildSourcesView } from './sourcesView';
import { DEFAULT_PACK } from './useModel';

interface Props { character: PoolInput & { offence?: Offence }; set: GemSet | null | undefined; tree: TreeData | null | undefined; table: ModTable | null | undefined; initialTicks?: string[]; ws?: WeaponStats | null; skills?: SkillData | null; children?: ReactNode; critBase?: number }
export default function SourcesCard({ character, set, tree, table, initialTicks, ws, skills, children, critBase }: Props) {
  const [ticked, setTicked] = useState<string[]>(() => initialTicks ?? loadTicks());
  const a = { pack: DEFAULT_PACK, allProjectilesHit: false, critBase };
  const pool = buildModPool(character, tree ?? null, table ?? null);
  const pick = damageUse(character.offence, set, a);
    const v = buildSourcesView(pick.use, set, pool, ticked, a, ws && skills ? { ws, skills } : undefined);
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
      {pick.why ? <p className="def-hint src-note">{pick.why}</p> : null}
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
      {children}
    </section>
  );
}
