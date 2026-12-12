// G1b: the Skill & Supports browser card in the Build Planner (approved mockups GEMS-G-A, find a gem, and GEMS-G-C, supports that fit).
// It only draws what app/src/offence/gemLibrary.ts (G1a) works out from the saved gem data; nothing is typed in here.
import { useState } from 'react';
import type { GemSet } from './offence/gemLoader';
import { buildLibrary, filterLibrary, gemDetail, supportsFor, tagChips } from './offence/gemLibrary';
import type { GemKind, LevelRow, SkillDetail, SupportDetail } from './offence/gemLibrary';
import { MARK_TEXT } from './offence/planSkillsView';
import { fmt } from './offence/view';

export interface BrowserStart { query?: string; kind?: GemKind; tags?: string[]; pick?: string | null; fit?: boolean }
const DOT = ' · ';
const MAX_ROWS = 60;
const MAX_CHIPS = 12;
const COLOUR_SHORT: Record<string, string> = { str: 'str', dex: 'dex', int: 'int', white: '' };
const word = (t: string): string => t[0].toUpperCase() + t.slice(1);
const range = (l: LevelRow, t: keyof LevelRow['min']): string => `${fmt(l.min[t] ?? 0, 0)}-${fmt(l.max[t] ?? 0, 0)}`;

function SkillCard({ d, fit, onFit }: { d: SkillDetail; fit: boolean; onFit: () => void }) {
  const head = [d.line || d.row.sub, d.attribute ? `${d.attribute} gem` : '', d.castTime ? `Cast time ${fmt(d.castTime, 2)} s` : ''].filter(Boolean).join('. ');
  return (
    <section className="card def-card">
      <h3>{d.row.name}</h3>
      <p className="def-hint">{head}.</p>
      {d.levels.length ? (
        <table className="gm-t">
          <thead><tr><th>Level</th>{d.damage.map((t) => <th className="n" key={t}>{word(t)} damage</th>)}<th className="n">Average</th></tr></thead>
          <tbody>{d.levels.map((l) => <tr key={l.level}><td>{l.level}</td>{d.damage.map((t) => <td className="n" key={t}>{range(l, t)}</td>)}<td className="n">{fmt(l.average, 1)}</td></tr>)}</tbody>
        </table>
      ) : <p className="def-hint">No base damage in the data for this skill (it may use your weapon, or deal damage another way).</p>}
      {d.other.length ? <p className="def-hint">Other numbers from the data: {d.other.join(', ')}.</p> : null}
      <div className="off-btns gm-btns"><button type="button" className={fit ? 'off-btn' : 'off-btn quiet'} onClick={onFit}>{fit ? 'Hide supports that fit' : 'Supports that fit'}</button></div>
    </section>
  );
}

function SupportCard({ d }: { d: SupportDetail }) {
  return (
    <section className="card def-card">
      <h3>{d.row.name}</h3>
      <p className="def-hint">{[d.row.sub, d.attribute ? `${d.attribute} gem` : ''].filter(Boolean).join('. ')}</p>
      <dl className="kv">
        <dt>Does</dt><dd>{d.does || 'No stats in the gem data.'}</dd>
        <dt>Needs</dt><dd>{d.needs || 'any skill'}</dd>
        {d.notWith ? <><dt>Not with</dt><dd>{d.notWith}</dd></> : null}
        <dt>Damage</dt><dd>{MARK_TEXT[d.mark]}</dd>
      </dl>
    </section>
  );
}

function FitCard({ gems, skill }: { gems: GemSet; skill: string }) {
  const rows = supportsFor(gems, skill);
  const fits = rows.filter((r) => r.fits);
  const not = rows.filter((r) => !r.fits);
  return (
    <section className="card def-card">
      <h3>Supports that fit {skill} <span className="gm-mut gm-h3r">{fits.length} fit, {not.length} do not</span></h3>
      <div className="table-wrap">
        <table className="gm-t">
          <thead><tr><th>Support</th><th>Does</th></tr></thead>
          <tbody>{fits.map((r) => <tr key={r.name}><td><b>{r.name}</b><small className="gm-good">fits</small></td><td>{r.does || '-'}</td></tr>)}</tbody>
        </table>
      </div>
      {not.length ? (
        <details className="maths"><summary>{not.length} supports do not fit, and why</summary>
          <div className="maths-body">
            <table className="gm-t"><tbody>{not.map((r) => <tr key={r.name} className="gm-dim"><td><b>{r.name}</b><small className="gm-bad">does not fit</small></td><td>{r.why}</td></tr>)}</tbody></table>
          </div>
        </details>
      ) : null}
      <p className="def-hint">Fit comes from the skill types in the gem data. What each support changes in damage comes later (setup compare).</p>
    </section>
  );
}

export default function GemBrowser({ gems, start = {} }: { gems: GemSet | null; start?: BrowserStart }) {
  const [query, setQuery] = useState(start.query ?? '');
  const [kind, setKind] = useState<GemKind>(start.kind ?? 'skill');
  const [tags, setTags] = useState<string[]>(start.tags ?? []);
  const [pick, setPick] = useState<string | null>(start.pick ?? null);
  const [fit, setFit] = useState(start.fit ?? false);
  if (!gems?.gems) return <section className="card def-card gm"><h3>Skill &amp; Supports</h3><p className="soon">The gem data is not here yet. It comes with the next game data update.</p></section>;
  const lib = buildLibrary(gems);
  const list = filterLibrary(lib, { query, kind, tags });
  const chips = tagChips(lib, kind).slice(0, MAX_CHIPS);
  const d = pick ? gemDetail(gems, pick) : null;
  const flip = (t: string): void => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t]);
  const choose = (k: GemKind): void => {
    setKind(k);
    setTags([]);
    setFit(false);
  };
  return (
    <div className="gm">
      <h2>Skill &amp; Supports</h2>
      <p className="gm-sub">Every skill and support gem in the game data, with the numbers the game gives it.</p>
      <div className="gm-row gm-3">
        <section className="card def-card">
          <h3>Find a gem</h3>
          <div className="gm-filt">
            <label htmlFor="gm-search">Search</label>
            <input id="gm-search" className="gm-in" placeholder="name or tag" value={query} onChange={(e) => setQuery(e.target.value)} />
            <span className="gm-lab">Type</span>
            <div className="gm-chips">
              <button type="button" className={kind === 'skill' ? 'chip on' : 'chip'} onClick={() => choose('skill')}>Skills</button>
              <button type="button" className={kind === 'support' ? 'chip on' : 'chip'} onClick={() => choose('support')}>Supports</button>
            </div>
            <span className="gm-lab">Tags</span>
            <div className="gm-chips">{chips.map((c) => <button type="button" key={c.tag} className={tags.includes(c.tag) ? 'chip on' : 'chip'} onClick={() => flip(c.tag)}>{c.tag}</button>)}</div>
          </div>
          <p className="gm-mut gm-count">{list.count}</p>
        </section>
        <section className="card def-card">
          <h3>{kind === 'skill' ? 'Skills' : 'Supports'}</h3>
          {list.rows.length ? (
            <ul className="gm-list">
              {list.rows.slice(0, MAX_ROWS).map((r) => (
                <li key={r.id} className={r.id === pick ? 'on' : ''}>
                  <button type="button" onClick={() => setPick(r.id)}><b>{r.name}</b><small>{r.sub}</small></button>
                  <span className={`gm-mut gem-${r.colour}`}>{COLOUR_SHORT[r.colour]}</span>
                </li>
              ))}
            </ul>
          ) : <p className="def-hint">No gem matches. Clear the search or a tag.</p>}
          {list.rows.length > MAX_ROWS ? <p className="def-hint">Showing the first {MAX_ROWS}{DOT}search or pick a tag to see the rest.</p> : null}
        </section>
        {d ? (d.kind === 'skill' ? <SkillCard d={d} fit={fit} onFit={() => setFit(!fit)} /> : <SupportCard d={d} />) : <section className="card def-card"><h3>Pick a gem</h3><p className="def-hint">Pick a gem in the list to see its numbers.</p></section>}
      </div>
      {d && d.kind === 'skill' && fit ? <FitCard gems={gems} skill={d.row.name} /> : null}
    </div>
  );
}
