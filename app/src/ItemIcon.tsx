// IC1: a small item picture from the app's own saved copy (./icons/items/...), or a placeholder the app draws itself. Never another site.
// The index is asked for only when this build was made with the icons (a define set by vite.config.ts); otherwise there is no request at all.
import { useEffect, useState } from 'react';
import { ICON_DIR, baseClassMap, iconFor, parseIconIndex } from './iconsLib';
import { loadBases } from './offence/bases';
import type { IconIndex } from './iconsLib';

declare const __POE2APP_ICONS__: boolean;
const ICONS_IN_BUILD = typeof __POE2APP_ICONS__ !== 'undefined' && __POE2APP_ICONS__;

let loading: Promise<IconIndex | null> | null = null;

// The index of saved icons, read once per visit from this site. Missing, or a build without icons, gives null.
export function loadIconIndex(fetchFn: typeof fetch = fetch, enabled: boolean = ICONS_IN_BUILD): Promise<IconIndex | null> {
  if (!enabled) return Promise.resolve(null);
  if (!loading) {
    loading = fetchFn(`./${ICON_DIR}/index.json`)
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => (t ? parseIconIndex(t) : null))
      .catch(() => null);
  }
  return loading;
}

let classes: Promise<Record<string, string>> | null = null;

// IC2: base name to item class from the app's own game/bases.json, read once per visit; {} on error.
export function useBaseClasses(load: () => Promise<unknown> = loadBases): Record<string, string> {
  const [map, setMap] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    classes ??= load().then(baseClassMap).catch(() => ({}));
    classes.then((c) => {
      if (live) setMap(c);
    });
    return () => {
      live = false;
    };
  }, [load]);
  return map;
}

export function useIconIndex(): IconIndex | null {
  const [index, setIndex] = useState<IconIndex | null>(null);
  useEffect(() => {
    let live = true;
    loadIconIndex().then((i) => {
      if (live) setIndex(i);
    });
    return () => {
      live = false;
    };
  }, []);
  return index;
}

export default function ItemIcon({ name, index, size = 'sm', base, unique, itemClass, onBroken }: { name: string; index: IconIndex | null; size?: 'sm' | 'md'; base?: string; unique?: boolean; itemClass?: string; onBroken?: () => void }) {
  const [broken, setBroken] = useState(false);
  const pick = iconFor(broken ? null : index, { name, base, unique, itemClass });
  if (pick.kind === 'unique') {
    return (
      <span className="item-ico-uq">
        <span className={`item-ico item-ico-${size} item-ico-unique`} aria-hidden="true">Q</span>
        <span className="chip item-ico-type">{pick.type}</span>
      </span>
    );
  }
  if (pick.kind === 'letter') return <span className={`item-ico item-ico-${size} item-ico-none`} aria-hidden="true">{(name.trim().charAt(0) || '?').toUpperCase()}</span>;
  return <img className={`item-ico item-ico-${size}`} src={pick.src} alt="" loading="lazy" decoding="async" onError={() => { setBroken(true); onBroken?.(); }} />;
}
