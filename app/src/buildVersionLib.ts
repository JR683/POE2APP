// Compares the passive tree version that a Path of Building 2 build was made for with the game's current patch (major.minor).
export type BuildState = 'older' | 'same' | 'newer' | 'unsaved' | 'unknown';

export interface BuildVersion {
  state: BuildState;
  tree: string; // as saved, e.g. 0_5
  treeGame: string; // the same as a game version, e.g. 0.5
  patch: string; // the game's current patch, from game/index.json
}

const pair = (v: string | null | undefined): [number, number] | null => {
  const m = /^(\d+)[._](\d+)/.exec(v ?? '');
  return m ? [Number(m[1]), Number(m[2])] : null;
};

export function buildVersion(treeVersion: string | null | undefined, currentPatch: string | null): BuildVersion {
  const t = pair(treeVersion);
  const g = pair(currentPatch);
  const out = (state: BuildState): BuildVersion => ({ state, tree: treeVersion ?? '', treeGame: t ? `${t[0]}.${t[1]}` : '', patch: currentPatch ?? '' });
  if (!t) return out('unsaved');
  if (!g) return out('unknown');
  const d = t[0] - g[0] || t[1] - g[1];
  return out(d < 0 ? 'older' : d > 0 ? 'newer' : 'same');
}

// The amber bar: only for a build that is older than the game.
export function bannerText(v: BuildVersion): { lead: string; rest: string } | null {
  if (v.state !== 'older') return null;
  return {
    lead: 'This build is older than the game.',
    rest: `It uses passive tree version ${v.tree} (game ${v.treeGame}); the game is on patch ${v.patch}. Stats and passives may be wrong. Export it again from a Path of Building 2 that supports this patch.`,
  };
}

// The grey line on the Character page. A build imported before 0.12.0 has no saved version and gets no bar.
export function lineText(v: BuildVersion): string | null {
  if (v.state === 'unsaved') return 'Game version of this build: not saved. Import it again so the app can check it against the game.';
  if (v.state === 'same') return `Built for passive tree version ${v.tree} (game ${v.treeGame}), same as the game.`;
  if (v.state === 'newer') return `Built for passive tree version ${v.tree} (game ${v.treeGame}), newer than the game patch ${v.patch}.`;
  return null;
}
