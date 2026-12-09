import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { onLiveSite, timeOf, usePriceIndex, usePriceSource, useSync } from './PriceSync';
import { clearDownloadedPrices } from './priceSource';
import { PUBLISHED_BASE, listRows, priceAge, publishedUrl, shortAge } from './priceSyncLib';
import { fetchLatestVersion, isNewerVersion } from './updateCheck';
import { APP_VERSION } from './version';

const STATE = { updated: 'Updated', kept: 'Kept an older copy: the last update failed', none: 'Not updated' };

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <span className="muted">{name}</span>
      <span>{children}</span>
    </div>
  );
}

// Settings card "Data and updates": where the prices come from, the button, every list's age and the app version.
export default function DataSettings() {
  const index = usePriceIndex();
  const source = usePriceSource();
  const { busy, msg, run } = useSync(index);
  const [note, setNote] = useState('');
  const [published, setPublished] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetchLatestVersion(fetch, onLiveSite ? 'version.json' : publishedUrl('version.json')).then((v) => alive && setPublished(v));
    return () => {
      alive = false;
    };
  }, []);
  const now = Date.now();
  const age = index ? priceAge(index, now) : null;
  const rows = index ? listRows(index, now) : [];
  const useBuiltIn = async () => setNote((await clearDownloadedPrices()) ? 'Now using the prices built into this app.' : 'Could not remove the downloaded prices.');
  return (
    <section className="card set-card">
      <h3>Data and updates</h3>
      <div className="set-grid">
        <div>
          <Row name="Price source">
            {onLiveSite ? 'The live site' : source?.downloaded ? (
              <>
                <span className="chip chip-ok">GitHub</span> downloaded {timeOf(source.savedAt)}
              </>
            ) : 'Built into this app'}
          </Row>
          <Row name="League">{index?.league ? `${index.league}${index.challengeLeague ? '' : ' (no challenge league running)'}` : 'unknown'}</Row>
          <Row name="Prices are">{age?.minutes == null ? 'unknown' : `${shortAge(age.minutes)} old (oldest list${age.oldest ? `, ${age.oldest}` : ''})`}</Row>
          <Row name="Built into this app">{timeOf(source?.bundledAt)}</Row>
          <Row name="Hourly job">
            <a href={PUBLISHED_BASE} target="_blank" rel="noreferrer">GitHub site</a>, every hour at :17
          </Row>
          {onLiveSite ? null : (
            <p className="set-buttons">
              <button className="btn btn-primary" disabled={!!busy} onClick={() => void run()}>
                {busy ? `Getting... ${busy[0]} of ${busy[1]}` : 'Get latest prices'}
              </button>{' '}
              {source?.downloaded ? (
                <button className="btn btn-quiet" disabled={!!busy} onClick={() => void useBuiltIn()}>
                  Use the prices built into this app
                </button>
              ) : null}
            </p>
          )}
          {msg ? <p className={`msg-line ${msg.status === 'failed' ? 'msg-bad' : 'msg-ok'}`}>{msg.title}. {msg.text}</p> : null}
          {note ? <p className="msg-line">{note}</p> : null}
        </div>
        <div>
          <Row name="App version on this PC">
            <strong>{APP_VERSION}</strong>
          </Row>
          <Row name="Published version on GitHub">
            <strong>{published ?? 'unknown'}</strong> {published && isNewerVersion(published, APP_VERSION) ? <span className="chip chip-new">newer</span> : null}
          </Row>
          {onLiveSite ? (
            <p className="pub-note">Updates install automatically: the app checks for a new version when it opens.</p>
          ) : (
            <>
          <h4>How to update the app</h4>
          <ol className="steps">
            <li>Close the app window or press Ctrl+C in the PowerShell that runs it.</li>
            <li>
              Double-click <code>update.cmd</code> in <code>D:\PROJECTS\POE2APP</code>. It downloads the new code and rebuilds (about a minute).
            </li>
            <li>
              Start the app again: <code>Set-Location D:\PROJECTS\POE2APP\app; npm.cmd run preview</code>
            </li>
          </ol>
          <p className="pub-note">Your saved prices stay. A browser cannot update itself, so the app only tells you when a new version is out.</p>
            </>
          )}
        </div>
      </div>
      <h4>Price lists ({rows.length})</h4>
      <table className="list-table">
        <thead>
          <tr>
            <th>List</th>
            <th className="num">Prices</th>
            <th>Age</th>
            <th>State</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td className="num">{r.count}</td>
              <td className={r.state === 'kept' ? 'st-warn' : ''}>{r.minutes === null ? '-' : `${shortAge(r.minutes)} old`}</td>
              <td className={`st-${r.state}`}>{r.state === 'none' && r.item ? 'Not updated: poe.ninja has no prices for it' : STATE[r.state]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="pub-note">
        Prices: <a href="https://poe.ninja" target="_blank" rel="noreferrer">poe.ninja</a> {'(https://poe.ninja)'}. Hourly copies are published at <a href={PUBLISHED_BASE} target="_blank" rel="noreferrer">{PUBLISHED_BASE}</a>. This app only reads those files and never contacts the game.
      </p>
    </section>
  );
}
