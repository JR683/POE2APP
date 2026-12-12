import changelogRaw from '../../CHANGELOG.md?raw';
import { parseChangelog } from './changelog';
import { useState } from 'react';
import type { ChangelogEntry } from './changelog';
import { KNOWN_ISSUES } from './knownIssues';
import { APP_VERSION } from './version';
import { KnownIssuesCard, Release, sectionId } from './WhatsNewParts';
import { countOf, filterEntries, shownGroups } from './whatsNewLib';

const entries = parseChangelog(changelogRaw).filter(
  (e) => e.version !== 'Unreleased' || e.sections.some((s) => s.items.length > 0),
);

const ALL = '*';
const nameOf = (e: ChangelogEntry): string => (e.version === 'Unreleased' ? 'Next' : e.version);
const titleOf = (e: ChangelogEntry): string => (e.version === 'Unreleased' ? 'Coming next (not released yet)' : 'Version ' + e.version);
const dateOf = (e: ChangelogEntry) => (e.date ? <span className="date"> {e.date}</span> : null);
const none = <p className="soon">No change matches that search.</p>;

// WN1: titled sections, a What's Still Broken card, and a bar at the top (jump links, version buttons, search, technical notes).
export default function WhatsNew() {
  const [sel, setSel] = useState<string>(entries[0]?.version ?? ALL);
  const [q, setQ] = useState('');
  const [tech, setTech] = useState(false);
  const searching = q.trim() !== '';
  const one = entries.find((e) => e.version === sel);
  const groups = one && !searching ? shownGroups(one.sections) : [];
  return (
    <section aria-labelledby="whatsnew-title" className="wn">
      <h2 id="whatsnew-title">What's new</h2>
      <p>You are running version {APP_VERSION}.</p>
      <div className="wn-bar">
        <nav className="wn-jump" aria-label="Quick jump">
          <strong>Quick jump</strong>
          <a className="wn-link bad" href="#wn-known">Still Broken ({KNOWN_ISSUES.length})</a>
          {groups.map((g) => (
            <a key={g.group.label} className="wn-link" href={'#' + sectionId(g.group.key, g.group.label)}>
              {g.group.label} ({g.items.length})
            </a>
          ))}
        </nav>
        <div className="wn-pills" role="group" aria-label="Versions">
          {entries.slice(0, 8).map((e) => (
            <button key={e.version} type="button" className="wn-pill" aria-pressed={!searching && sel === e.version} onClick={() => { setSel(e.version); setQ(''); }}>
              {nameOf(e)}
            </button>
          ))}
          <button type="button" className="wn-pill" aria-pressed={!searching && sel === ALL} onClick={() => { setSel(ALL); setQ(''); }}>
            All versions
          </button>
        </div>
        <div className="wn-tools">
          <input type="search" value={q} placeholder="Search all changes" aria-label="Search all changes" onChange={(ev) => setQ(ev.target.value)} />
          <label>
            <input type="checkbox" checked={tech} onChange={(ev) => setTech(ev.target.checked)} /> Show technical notes
          </label>
        </div>
      </div>
      <KnownIssuesCard />
      {entries.length === 0 ? (
        <p>No release notes yet.</p>
      ) : searching ? (
        <SearchList found={filterEntries(entries, q)} tech={tech} />
      ) : one ? (
        <article className="entry wn-entry">
          <h3>
            {titleOf(one)}
            {dateOf(one)}
          </h3>
          <Release entry={one} tech={tech} ids />
        </article>
      ) : (
        entries.map((e) => (
          <details key={e.version} className="wn-ver">
            <summary>
              <strong>{titleOf(e)}</strong>
              {dateOf(e)}
              <span className="chip">{countOf(e)} changes</span>
            </summary>
            <Release entry={e} tech={tech} ids={false} />
          </details>
        ))
      )}
    </section>
  );
}

function SearchList({ found, tech }: { found: ChangelogEntry[]; tech: boolean }) {
  if (!found.length) return none;
  return (
    <>
      {found.map((e) => (
        <article key={e.version} className="entry wn-entry">
          <h3>
            {titleOf(e)}
            {dateOf(e)}
          </h3>
          <Release entry={e} tech={tech} ids={false} />
        </article>
      ))}
    </>
  );
}
