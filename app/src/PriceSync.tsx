import { useEffect, useState } from 'react';
import { onPricesChanged, priceFetch, priceSourceInfo, syncPrices } from './priceSource';
import type { SourceInfo } from './priceSource';
import { isPublishedOrigin, priceAge, shortAge, syncMessage } from './priceSyncLib';
import type { SyncMessage } from './priceSyncLib';
import { loadPriceIndex } from './pricesLib';
import type { PriceIndex } from './pricesLib';

// On https://jr683.github.io/POE2APP/ the built-in prices ARE the published ones, so there is no button there.
export const onLiveSite = typeof location !== 'undefined' && isPublishedOrigin(location.href);

// Goes up by one whenever new prices are saved or the download is dropped, so screens reload.
export function usePricesVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => onPricesChanged(() => setVersion((n) => n + 1)), []);
  return version;
}

function useReloaded<T>(load: () => Promise<T>): T | undefined {
  const version = usePricesVersion();
  const [value, setValue] = useState<T | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    load().then((v) => alive && setValue(() => v));
    return () => {
      alive = false;
    };
  }, [version]);
  return value;
}
export const usePriceIndex = (): PriceIndex | null | undefined => useReloaded(() => loadPriceIndex(priceFetch));
export const usePriceSource = (): SourceInfo | undefined => useReloaded(priceSourceInfo);

export function useSync(index: PriceIndex | null | undefined) {
  const [busy, setBusy] = useState<[number, number] | null>(null);
  const [msg, setMsg] = useState<SyncMessage | null>(null);
  const run = async () => {
    setBusy([0, 0]);
    setMsg(null);
    let total = 0;
    const result = await syncPrices((done, all) => {
      total = all;
      setBusy([done, all]);
    });
    setBusy(null);
    setMsg(syncMessage(result, index?.league ?? null, total));
  };
  return { busy, msg, run };
}

export const timeOf = (iso: string | null | undefined): string => (iso ? new Date(iso).toLocaleString() : 'unknown');

// Market Intel header: title, league chip, status line and the Get latest prices button.
export default function SyncBar() {
  const index = usePriceIndex();
  const source = usePriceSource();
  const { busy, msg, run } = useSync(index);
  const age = index ? priceAge(index, Date.now()) : null;
  const from = onLiveSite ? 'the live site' : source?.downloaded ? 'GitHub' : "this PC's build";
  let look = '';
  let dot = '';
  let title = '';
  let sub = '';
  if (busy) {
    dot = 'busy';
    title = `Getting prices... ${busy[0]} of ${busy[1]} lists`;
    sub = 'Nothing changes until all lists are downloaded and checked. Your current prices stay in use.';
  } else if (msg?.status === 'failed') {
    look = 'error';
    dot = 'bad';
    title = msg.title;
    sub = msg.text;
  } else if (index === undefined) {
    title = 'Checking the saved prices...';
  } else if (!age || age.minutes === null) {
    dot = 'old';
    title = 'No usable prices yet';
    sub = onLiveSite ? 'The live site gets prices once an hour. Reload the page for newer ones.' : 'Press the button to get prices from GitHub.'; // STAMP10
  } else if (age.stale) {
    look = 'stale';
    dot = 'old';
    title = `Prices are ${shortAge(age.minutes)} old`;
    sub = `Prices from ${from}.${age.oldest ? ` Oldest list: ${age.oldest} (its last update failed, so an older copy is kept). The other lists are ${shortAge(age.newest ?? 0)} old.` : ''}`;
  } else {
    title = `Prices from ${from}, ${shortAge(age.minutes)} old`;
    sub = source?.downloaded ? `Downloaded ${timeOf(source.savedAt)} and kept on this PC. Source: poe.ninja.` : onLiveSite ? 'They update once an hour. Reload the page for newer ones. Source: poe.ninja.' : 'Built into this app. Press the button to get newer prices from GitHub. Source: poe.ninja.';
  }
  return (
    <>
      <div className="sync-head">
        <h2>Market Intel</h2>
        {index?.league ? <span className="chip chip-ok">League: {index.league}</span> : null}
      </div>
      <div className={`sync-bar ${look}`} role="status">
        <span className={`sync-dot ${dot}`} />
        <div className="sync-text">
          <strong>{title}</strong>
          <span className="sync-sub">{sub}</span>
          {busy ? (
            <div className="progress">
              <span style={{ width: `${busy[1] ? (100 * busy[0]) / busy[1] : 0}%` }} />
            </div>
          ) : null}
        </div>
        {onLiveSite ? null : (
          <button className="btn btn-primary" disabled={!!busy} onClick={() => void run()}>
            {busy ? 'Getting...' : msg?.status === 'failed' ? 'Try again' : 'Get latest prices'}
          </button>
        )}
      </div>
      {msg && msg.status !== 'failed' ? <p className="msg-line msg-ok">{msg.title}. {msg.text}</p> : null}
    </>
  );
}
