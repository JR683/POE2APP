// P08e: the pieces behind the Passive tree page's results list, "Your tree in words" drawer and keyboard keys. Pure functions.
import { BUTTON_STEP, fitMine, kindName, nameOf, zoomAbout } from './treeLib';
import type { Prepared, View } from './treeLib';

export const RESULT_LIMIT = 8;
export const KEY_PAN = 80;

export interface ResultRow { id: number; name: string; kind: string; on: boolean }
// The first rows of a search, with a word for the kind of node so colour is never the only signal.
export function resultRows(p: Prepared, ids: number[], limit = RESULT_LIMIT): ResultRow[] {
  const rows: ResultRow[] = [];
  for (const id of ids.slice(0, limit)) {
    const n = p.nodes.get(id);
    if (n) rows.push({ id, name: nameOf(n, p), kind: n.asc ? `${kindName(n.k)}, ascendancy` : kindName(n.k), on: p.alloc.has(id) });
  }
  return rows;
}

export interface WordGroup { key: 'asc' | 'keystones' | 'notables' | 'sockets'; title: string; ids: number[] }
// What the build has taken, by kind, each group sorted by name. Small passives and attributes stay on the map only.
export function treeInWords(p: Prepared): WordGroup[] {
  const pick = (test: (k: string, asc: boolean) => boolean): number[] =>
    [...p.alloc].map((id) => p.nodes.get(id)).filter((n) => n !== undefined && test(n.k, !!n.asc))
      .sort((a, b) => (a && b ? nameOf(a, p).localeCompare(nameOf(b, p)) || a.id - b.id : 0)).map((n) => (n ? n.id : 0));
  return [
    { key: 'asc', title: 'Ascendancy', ids: pick((k, asc) => asc && (k === 'n' || k === 'k')) },
    { key: 'keystones', title: 'Keystones', ids: pick((k, asc) => !asc && k === 'k') },
    { key: 'notables', title: 'Notables', ids: pick((k, asc) => !asc && k === 'n') },
    { key: 'sockets', title: 'Jewel sockets', ids: pick((k) => k === 'j') },
  ];
}
// For example "Attributes: 8 Strength, 5 Dexterity". Empty when no attribute choice is known.
export function attributeLine(p: Prepared): string {
  const count: Record<string, number> = {};
  for (const id of p.alloc) { const name = p.nodes.get(id)?.k === 'a' ? p.attr.get(id) : undefined; if (name) count[name] = (count[name] ?? 0) + 1; }
  const parts = ['Strength', 'Dexterity', 'Intelligence'].filter((n) => count[n]).map((n) => `${count[n]} ${n}`);
  return parts.length ? `Attributes: ${parts.join(', ')}. ` : '';
}

// Keys on the focused map: arrows move, + and - zoom, 0 returns to My tree. null: not a map key.
export function keyView(p: Prepared, v: View, key: string, w: number, h: number): View | null {
  if (key === 'ArrowLeft') return { ...v, x: v.x + KEY_PAN };
  if (key === 'ArrowRight') return { ...v, x: v.x - KEY_PAN };
  if (key === 'ArrowUp') return { ...v, y: v.y + KEY_PAN };
  if (key === 'ArrowDown') return { ...v, y: v.y - KEY_PAN };
  if (key === '+' || key === '=') return zoomAbout(v, BUTTON_STEP, w / 2, h / 2);
  if (key === '-' || key === '_') return zoomAbout(v, 1 / BUTTON_STEP, w / 2, h / 2);
  if (key === '0') return fitMine(p, w, h);
  return null;
}
