// P08b: helpers for the passive tree art (node icon sheets, frames and the centre ring). Node runs this file directly, so the import names the .ts file.
import { TREE_EXPORT_BASE } from './treeDataLib.ts';

export const TREE_ART_CREDIT = 'Passive tree art \u00a9 Grinding Gear Games';
export const ART_SOURCES = ['skills.webp', 'skills-disabled.webp', 'frame.webp', 'jewel.webp', 'group-background.webp'] as const;
export const ART_OUTPUTS = ['icons', 'icons-off', 'frames', 'circle'] as const;
export const ART_QUALITY = 55;
export const CIRCLE_WIDTH = 1024;
export const treeArtUrl = (file: string): string => `${TREE_EXPORT_BASE}assets/${file}`;

export interface ArtStamp {
  schema: 1;
  commit: string | null; // the tree export commit the art was built with
  fetchedAt: string;
  bytes: Record<string, number>; // output name -> file size
  frameSheetH: number; // the jewel frames start at this y on frames.webp
  circleBox: [number, number, number, number]; // the ring's box on the right half of group-background.webp: left, top, width, height
  circleW: number;
}

export interface Box { left: number; top: number; width: number; height: number }

// The box that holds every pixel with some opacity (alpha above 0), or null when the image is empty.
export function alphaBox(data: Uint8Array, width: number, height: number, channels: number): Box | null {
  if (channels < 4) return null;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * channels + 3] === 0) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  }
  return x1 < 0 ? null : { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

// The frame sheet with the jewel sheet joined below it: the sheet size and where the jewel sheet starts.
export function frameSheet(frame: { width: number; height: number }, jewel: { width: number; height: number }): { width: number; height: number; jewelTop: number } {
  return { width: Math.max(frame.width, jewel.width), height: frame.height + jewel.height, jewelTop: frame.height };
}

export function artSizeProblem(name: string, bytes: number): string | null {
  if (bytes < 500) return `${name} came out only ${bytes} bytes`;
  if (bytes > 3_000_000) return `${name} came out ${bytes} bytes, which is too large`;
  return null;
}

export function parseArtStamp(text: string): ArtStamp | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const o = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const box = o.circleBox;
  if (o.schema !== 1 || typeof o.frameSheetH !== 'number' || typeof o.circleW !== 'number') return null;
  if (!Array.isArray(box) || box.length !== 4 || !box.every((n) => typeof n === 'number')) return null;
  const bytes: Record<string, number> = {};
  for (const [k, v] of Object.entries((o.bytes !== null && typeof o.bytes === 'object' ? o.bytes : {}) as Record<string, unknown>)) if (typeof v === 'number') bytes[k] = v;
  return {
    schema: 1, commit: typeof o.commit === 'string' ? o.commit : null, fetchedAt: typeof o.fetchedAt === 'string' ? o.fetchedAt : '',
    bytes, frameSheetH: o.frameSheetH, circleBox: box as [number, number, number, number], circleW: o.circleW,
  };
}

// True when the saved art was built from the same tree export commit and all four files are there. With no commit known, saved art is kept.
export function artIsFresh(stamp: ArtStamp | null, commit: string | null, present: string[]): boolean {
  if (!stamp || !ART_OUTPUTS.every((n) => present.includes(n))) return false;
  return commit === null || stamp.commit === commit;
}
