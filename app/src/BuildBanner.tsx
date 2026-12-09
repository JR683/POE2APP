import { useEffect, useState } from 'react';
import { bannerText, buildVersion, lineText } from './buildVersionLib';
import { loadGameIndex } from './gameDataLib';
import type { Character } from './pobImport';

export function BuildBannerBody({ treeVersion, currentPatch, line = false }: { treeVersion: string | null | undefined; currentPatch: string | null; line?: boolean }) {
  const v = buildVersion(treeVersion, currentPatch);
  if (line) {
    const text = lineText(v);
    return text ? <p className="soon build-line">{text}</p> : null;
  }
  const b = bannerText(v);
  return b ? (
    <p className="item-note build-banner" role="status">
      <strong>{b.lead}</strong> {b.rest}
    </p>
  ) : null;
}

// Amber bar (Dashboard, Character) for a build older than the game; with line, the grey version line for the Character page.
export default function BuildBanner({ character, line = false }: { character: Character | null; line?: boolean }) {
  const [patch, setPatch] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadGameIndex().then((i) => alive && setPatch(i ? i.currentPatch : null));
    return () => {
      alive = false;
    };
  }, []);
  return character ? <BuildBannerBody treeVersion={character.treeVersion} currentPatch={patch} line={line} /> : null;
}
