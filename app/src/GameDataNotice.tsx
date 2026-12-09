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
  return (
    <div className={`game-data-notice game-${status}`} role={status === 'older' ? 'status' : undefined}>
      <p>
        Item data: patch {index.dataPatch}, {count} item bases.
        {status === 'older' ? ` The game is on patch ${index.currentPatch}: item data is older than the current patch.` : ''}
        {status === 'current' ? ' Up to date with the current patch.' : ''}
        {status === 'newer' ? ` Newer than the last known game patch ${index.currentPatch}.` : ''}
        {status === 'unknown' ? ' The current game patch could not be checked.' : ''}
      </p>
    </div>
  );
}
