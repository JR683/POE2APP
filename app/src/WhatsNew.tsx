import changelogRaw from '../../CHANGELOG.md?raw';
import { parseChangelog } from './changelog';
import { APP_VERSION } from './version';

const entries = parseChangelog(changelogRaw).filter(
  (e) => e.version !== 'Unreleased' || e.sections.some((s) => s.items.length > 0),
);

export default function WhatsNew() {
  return (
    <section aria-labelledby="whatsnew-title">
      <h2 id="whatsnew-title">What's new</h2>
      <p>You are running version {APP_VERSION}.</p>
      {entries.length === 0 ? (
        <p>No release notes yet.</p>
      ) : (
        entries.map((entry) => (
          <article key={entry.version} className="entry">
            <h3>
              {entry.version === 'Unreleased' ? 'Coming next (not released yet)' : `Version ${entry.version}`}
              {entry.date ? <span className="date"> {entry.date}</span> : null}
            </h3>
            {entry.sections.map((section) => (
              <div key={section.heading}>
                <h4>{section.heading}</h4>
                <ul>
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </article>
        ))
      )}
    </section>
  );
}
