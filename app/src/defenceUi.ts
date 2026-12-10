// Pure helpers for the Defence tab and the Dashboard card (D3b): labels, number text, bar widths, the Armour curve
// and the choices the tab remembers (localStorage key poe2app.defence). No React here, so it is easy to test.
import type { Confidence, DmgType } from './defence/types';
import { DAMAGE_TYPES } from './defence/types';

export const TYPE_LABEL: Record<DmgType, string> = { physical: 'Physical', fire: 'Fire', cold: 'Cold', lightning: 'Lightning', chaos: 'Chaos' };
export const CONF_LABEL: Record<Confidence, string> = { confirmed: '✓ Confirmed', 'community-tested': '◐ Community-tested', unverified: '? Unverified' };
export const DERIVED_PDR = "Derived from Path of Building's total";

const fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
export const num = (x: number | null | undefined, dp = 0): string => (fin(x) ? x.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }) : '--');
export const pct = (x: number | null | undefined, dp = 1): string => (fin(x) ? `${x.toFixed(dp)}%` : '--');
export const signedPct = (x: number | null | undefined): string => (fin(x) ? `${x >= 0 ? '+' : ''}${x.toFixed(0)}%` : '');

// Long decimals inside engine text (e.g. 337.9214439777501) shown as whole numbers with commas.
export const tidy = (text: string): string => text.replace(/\d+\.\d{3,}/g, (m) => num(Number(m)));

// Widths in % for a stacked bar; parts at or below 0 get 0.
export function stackWidths(parts: number[]): number[] {
  const total = parts.reduce((a, b) => a + Math.max(0, b), 0);
  return parts.map((p) => (total > 0 ? (Math.max(0, p) / total) * 100 : 0));
}
export const barPct = (value: number, max: number): number => (max > 0 && fin(value) ? Math.min(100, Math.max(0, (value / max) * 100)) : 0);

// The Armour curve on a log scale: x from the smallest to the biggest hit size, y from 100% (top) to 0% (bottom).
export interface CurveBox { x0: number; y0: number; w: number; h: number }
export const CURVE_BOX: CurveBox = { x0: 30, y0: 10, w: 270, h: 80 };
export function curveScale(curve: Array<{ size: number; reductionPct: number }>, box: CurveBox = CURVE_BOX) {
  const sizes = curve.map((c) => c.size).filter((s) => s > 0);
  const lo = Math.log10(Math.min(...sizes));
  const hi = Math.log10(Math.max(...sizes));
  const xOf = (size: number) => box.x0 + ((Math.log10(Math.min(Math.max(size, 10 ** lo), 10 ** hi)) - lo) / (hi - lo || 1)) * box.w;
  const yOf = (p: number) => box.y0 + ((100 - Math.min(100, Math.max(0, p))) / 100) * box.h;
  const points = curve.map((c) => `${xOf(c.size).toFixed(1)},${yOf(c.reductionPct).toFixed(1)}`).join(' ');
  const ticks = [100, 1000, 10000, 100000].filter((t) => Math.log10(t) >= lo && Math.log10(t) <= hi);
  return { xOf, yOf, points, ticks };
}

// The hit size slider runs to about four times the pools, in steps of 1,000.
export const sliderMax = (pools: number): number => Math.max(1000, Math.ceil((Math.max(0, pools) * 4) / 1000) * 1000);
export const levelOptions = (min: number | null, max: number | null): number[] => (min !== null && max !== null && max >= min ? Array.from({ length: max - min + 1 }, (_, i) => min + i) : []);

// A typed accuracy: whole numbers from 0 to 1,000,000. An empty box means "use the monster level".
export function parseAccuracy(text: string): number | null {
  const t = text.trim().replace(/,/g, '');
  if (!/^\d{1,7}$/.test(t)) return null;
  const n = Number(t);
  return n <= 1_000_000 ? n : null;
}

export interface DefenceSettings { tab: 'stats' | 'defence' | 'offence'; packId: string | null; type: DmgType; size: number | null; level: number | null; accuracy: number | null }
export const DEFENCE_KEY = 'poe2app.defence';
export const DEFAULT_DEFENCE: DefenceSettings = { tab: 'stats', packId: null, type: 'physical', size: null, level: null, accuracy: null };
interface KeyStore { getItem(key: string): string | null; setItem(key: string, value: string): void }
function browserStore(): KeyStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function cleanDefence(raw: unknown): DefenceSettings {
  const o = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const n = (v: unknown, lo: number, hi: number) => (fin(v) && v >= lo && v <= hi ? Math.round(v) : null);
  return {
    tab: o.tab === 'defence' || o.tab === 'offence' ? o.tab : 'stats',
    packId: typeof o.packId === 'string' && /^poe2-[\w.-]{1,40}$/.test(o.packId) ? o.packId : null,
    type: DAMAGE_TYPES.includes(o.type as DmgType) ? (o.type as DmgType) : 'physical',
    size: n(o.size, 1, 10_000_000), level: n(o.level, 1, 1000), accuracy: n(o.accuracy, 0, 1_000_000),
  };
}
export function loadDefence(store: KeyStore | null = browserStore()): DefenceSettings {
  try {
    return cleanDefence(JSON.parse(store?.getItem(DEFENCE_KEY) ?? 'null'));
  } catch {
    return { ...DEFAULT_DEFENCE };
  }
}
export function saveDefence(s: DefenceSettings, store: KeyStore | null = browserStore()): boolean {
  try {
    store?.setItem(DEFENCE_KEY, JSON.stringify(cleanDefence(s)));
    return !!store;
  } catch {
    return false;
  }
}
