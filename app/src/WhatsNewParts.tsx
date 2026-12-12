// WN1: pieces of the What's new page.
import type { ChangelogEntry } from './changelog';
import { ISSUES_UPDATED, KNOWN_ISSUES, STATE_LABEL } from './knownIssues';
import { shownGroups, tidyItem } from './whatsNewLib';

export function Item({ raw, tech }: { raw: string; tech: boolean }) {
  const t = tidyItem(raw);
  return (
    <li className="wn-item">
      <strong className="wn-t">{t.title}</strong>
      {t.lead ? <p className="wn-d">{t.lead}</p> : null}
      {t.more ? (
        <details className="wn-more">
          <summary>More detail</summary>
          <p className="wn-d">{t.more}</p>
        </details>
      ) : null}
      {tech && t.tech.length ? <p className="wn-tech">Technical notes: {t.tech.join('; ')}</p> : null}
    </li>
  );
}

// ids: section ids for the jump links, only when one release is on screen.
export function Release({ entry, tech, ids }: { entry: ChangelogEntry; tech: boolean; ids: boolean }) {
  return (
    <div className="wn-rel">
      {shownGroups(entry.sections).map((g) => (
        <section key={g.group.label} id={ids ? sectionId(g.group.key, g.group.label) : undefined} className="wn-sec">
          <h4 className={'wn-h wn-' + g.group.key}>
            <span className="wn-badge">{g.group.label}</span>
            <span className="wn-count">{g.items.length}</span>
          </h4>
          <ul className="wn-items">
            {g.items.map((raw, n) => (
              <Item key={n} raw={raw} tech={tech} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export const sectionId = (key: string, label: string): string => 'wn-sec-' + (key === 'other' ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : key);

export function KnownIssuesCard() {
  return (
    <section id="wn-known" className="card wn-known" aria-labelledby="wn-known-title">
      <h3 id="wn-known-title">What's Still Broken</h3>
      <p className="wn-sub">Known problems and things not built yet. Last checked {ISSUES_UPDATED}.</p>
      <ul className="wn-items">
        {KNOWN_ISSUES.map((k) => (
          <li key={k.id} className="wn-item">
            <span className={'wn-state wn-s-' + k.state}>{STATE_LABEL[k.state]}</span>
            <span className="wn-area">{k.area}</span>
            <strong className="wn-t">{k.title}</strong>
            <p className="wn-d">{k.text}</p>
            {k.workaround ? <p className="wn-fix">Workaround: {k.workaround}</p> : null}
            {k.plan ? <p className="wn-plan">{k.plan}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
