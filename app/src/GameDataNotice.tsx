import { useEffect, useState } from 'react';
import { loadGameIndex, patchStatus, type GameIndex } from './gameDataLib';

// Warns when the saved game data is older than the live game patch, or its patch is unknown.
export default function GameDataNotice() {
  const [index, setIndex] = useState<GameIndex | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadGameIndex().then((loaded) => alive && setIndex(loaded));
    return () => {
      alive = false;
    };
  }, []);

  if (index === undefined) return null;
  return <NoticeBody index={index} />;
}

export function NoticeBody({ index }: { index: GameIndex | null }) {
  if (index === null || index.dataPatch === null) {
    return <p className="game-data-notice">Game data (item bases) has not been imported yet.</p>;
  }
  const status = patchStatus(index.dataPatch, index.currentPatch);
  const count = index.counts.bases ?? 0;
  const unique = index.counts.uniqueOnly ?? 0;
  const g = index.guard;
  const fewer = g ? Math.round((1 - g.bases / Math.max(1, count)) * 100) : 0;
  return (
    <div className={`game-data-notice game-${g ? 'guard' : status}`} role={g || status === 'older' ? 'status' : undefined}>
      <p>
        {g ? 'Item bases kept at the last good copy: ' : 'Item bases: '}patch {index.dataPatch} (the stamp of the item data source; the gem data comes from Path of Building and can be newer), {count.toLocaleString('en-US')} item bases{unique > 0 ? ` (${unique} only on uniques)` : ''}.
        {g ? ` The newest export${g.patch ? ` (patch ${g.patch})` : ''} looked incomplete or older (${g.bases.toLocaleString('en-US')} item bases${fewer > 0 ? `, ${fewer}% fewer` : ''}), so it was not used. Checked again every hour.` : ''}
        {status === 'older' ? ` The game is on patch ${index.currentPatch}, but the item data source has not published it yet, so new item bases are missing. The Item Analyzer will say "Base not found in the item data" for them. Checked again every hour.` : ''}
        {!g && status === 'current' ? ' Up to date with the current patch.' : ''}
        {!g && status === 'newer' ? ` Newer than the last known game patch ${index.currentPatch}.` : ''}
        {!g && status === 'unknown' ? ' The current game patch could not be checked.' : ''}
      </p>
    </div>
  );
}
