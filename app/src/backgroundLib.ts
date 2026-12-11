import { NAV } from './navItems';

export const ART_COUNT = 14;
export const ART_CREDIT = 'Artwork © Grinding Gear Games';
// 6, 8 and 14 are spares: they only show in timer or shuffle mode, or when picked.
export const PANEL_ART: Record<string, number> = { dashboard: 5, item: 12, builds: 1, tree: 7, skills: 2, market: 3, character: 10, loot: 4, glog: 13, recs: 9, settings: 11 };
export const ART_ORDER = [5, 6, 8, 13, 14, 12, 1, 7, 2, 3, 10, 4, 9, 11];
export const INTERVALS = [30, 60, 300];

export type Strength = 'subtle' | 'normal' | 'bold';
export type Mode = 'panel' | 'timer' | 'fixed';
export interface BackgroundSettings {
  on: boolean;
  strength: Strength;
  mode: Mode;
  seconds: number;
  shuffle: boolean;
  fixed: number;
}
export const DEFAULT_BACKGROUND: BackgroundSettings = { on: true, strength: 'normal', mode: 'panel', seconds: 60, shuffle: false, fixed: 5 };

const KEY = 'poe2app.background';
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function parseBackground(raw: string | null): BackgroundSettings {
  let o: Record<string, unknown> = {};
  try {
    o = { ...JSON.parse(raw ?? '{}') };
  } catch {
    o = {};
  }
  const d = DEFAULT_BACKGROUND;
  return {
    on: typeof o.on === 'boolean' ? o.on : d.on,
    strength: o.strength === 'subtle' || o.strength === 'normal' || o.strength === 'bold' ? o.strength : d.strength,
    mode: o.mode === 'panel' || o.mode === 'timer' || o.mode === 'fixed' ? o.mode : d.mode,
    seconds: typeof o.seconds === 'number' && INTERVALS.includes(o.seconds) ? o.seconds : d.seconds,
    shuffle: typeof o.shuffle === 'boolean' ? o.shuffle : d.shuffle,
    fixed: typeof o.fixed === 'number' && ART_ORDER.includes(o.fixed) ? o.fixed : d.fixed,
  };
}
export function loadBackground(store: Store | null = browserStore()): BackgroundSettings {
  try {
    return parseBackground(store ? store.getItem(KEY) : null);
  } catch {
    return DEFAULT_BACKGROUND;
  }
}
export function saveBackground(s: BackgroundSettings, store: Store | null = browserStore()): boolean {
  try {
    if (!store) return false;
    store.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

const pad = (n: number) => String(n).padStart(2, '0');
export const artUrl = (n: number) => `./art/bg-${pad(n)}.webp`;
export const thumbUrl = (n: number) => `./art/bg-${pad(n)}-thumb.webp`;
export function artLabel(n: number): string {
  const id = Object.keys(PANEL_ART).find((k) => PANEL_ART[k] === n);
  return id ? (NAV.find((x) => x.id === id)?.label ?? id) : 'Dashboard (spare)';
}

export function nextArt(current: number, shuffle: boolean, rand: () => number = Math.random): number {
  if (shuffle) {
    const others = ART_ORDER.filter((n) => n !== current);
    return others[Math.min(others.length - 1, Math.floor(rand() * others.length))];
  }
  return ART_ORDER[(ART_ORDER.indexOf(current) + 1) % ART_ORDER.length];
}
export function artForPanel(s: BackgroundSettings, panel: string, shown: number, rand: () => number = Math.random): number {
  if (s.mode === 'fixed') return s.fixed;
  if (s.mode === 'timer') return shown;
  return s.shuffle ? nextArt(shown, true, rand) : (PANEL_ART[panel] ?? 5);
}
export function upcomingArt(s: BackgroundSettings, panel: string, shown: number): number | null {
  if (!s.on || s.shuffle || s.mode === 'fixed') return null;
  if (s.mode === 'timer') return nextArt(shown, false);
  const ids = Object.keys(PANEL_ART);
  return PANEL_ART[ids[(Math.max(0, ids.indexOf(panel)) + 1) % ids.length]];
}
