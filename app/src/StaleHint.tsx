import { onLiveSite, usePriceIndex, useSync } from './PriceSync';
import { ACTIONS_URL, priceAge, shortAge } from './priceSyncLib';

// Dashboard bar, shown only while the oldest price list is more than 3 hours old.
export default function StaleHint() {
  const index = usePriceIndex();
  const { busy, msg, run } = useSync(index);
  const age = index ? priceAge(index, Date.now()) : null;
  if (!age || age.minutes === null || !age.stale) return null;
  const githubOld = msg?.status === 'same';
  return (
    <div className="hint-bar" role="status">
      <span className="grow">
        <strong>Prices are {shortAge(age.minutes)} old</strong>
        {githubOld ? (
          <>
            , and GitHub's copy is also old. The hourly job may have stopped. Check the <a href={ACTIONS_URL} target="_blank" rel="noreferrer">Actions page</a> ({ACTIONS_URL}).
          </>
        ) : (
          `${age.oldest ? ` (oldest list: ${age.oldest})` : ''}. Item prices and keep/sell hints may be off.${msg?.status === 'failed' ? ` ${msg.title}. ${msg.text}` : ''}`
        )}
      </span>
      {onLiveSite ? null : (
        <button className="btn" disabled={!!busy} onClick={() => void run()}>
          {busy ? 'Getting...' : githubOld || msg?.status === 'failed' ? 'Try again' : 'Get latest prices'}
        </button>
      )}
    </div>
  );
}

export function StaleChip() {
  const index = usePriceIndex();
  const age = index ? priceAge(index, Date.now()) : null;
  return age && age.minutes !== null && age.stale ? (
    <p className="soon">
      <span className="chip chip-new">Prices {shortAge(age.minutes)} old</span>
    </p>
  ) : null;
}
