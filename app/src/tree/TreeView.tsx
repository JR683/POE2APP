// P08d2: the Passive tree page, layout B: the whole map with the tools on top, the node card floating beside the node (a bottom sheet on phones), and a legend.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Character } from '../pobImport';
import { parseTree } from '../treeDataLib';
import type { TreeData } from '../treeDataLib';
import TreeMap from './TreeMap';
import { NO_IMAGES, loadTreeImages } from './treeDraw';
import type { TreeImages } from './treeDraw';
import { BUTTON_STEP, fitAll, fitMine, kindName, nameOf, prepTree, searchTree, statsOf, treeFileUrl, treeVersionKey, versionNote, zoomAbout, zoomToNode, zoomToPath } from './treeLib';
import type { View } from './treeLib';

export type TreeLoad = TreeData | 'loading' | 'missing';

// tree.json is checked with the server each visit (no-cache: a quick "not modified" when unchanged); the pictures are cached by tree version.
export async function fetchTree(fetchFn: typeof fetch = fetch): Promise<TreeData | null> {
  try {
    const res = await fetchFn(treeFileUrl('tree.json', ''), { cache: 'no-cache' });
    return res.ok ? parseTree(await res.text()) : null;
  } catch {
    return null;
  }
}

export default function TreeView({ character }: { character: Character | null }) {
  const [tree, setTree] = useState<TreeLoad>('loading');
  const [imgs, setImgs] = useState<TreeImages>(NO_IMAGES);
  useEffect(() => {
    let live = true;
    fetchTree().then((t) => { if (live) setTree(t ?? 'missing'); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (typeof tree !== 'object') return;
    let live = true;
    loadTreeImages(treeVersionKey(tree)).then((i) => { if (live) setImgs(i); });
    return () => { live = false; };
  }, [tree]);
  return <TreeBody character={character} tree={tree} imgs={imgs} />;
}

const note = (text: string) => <section className="card"><h2>Passive tree</h2><p className="soon">{text}</p></section>;

export function TreeBody({ character, tree, imgs }: { character: Character | null; tree: TreeLoad; imgs: TreeImages }) {
  const ct = character?.tree;
  const p = useMemo(() => (typeof tree === 'object' && ct ? prepTree(tree, ct) : null), [tree, ct]);
  const [q, setQ] = useState('');
  const [view, setView] = useState<View | null>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const [sel, setSel] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const hitList = useMemo(() => (p ? searchTree(p, q) : []), [p, q]);
  const hits = useMemo(() => new Set(hitList), [hitList]);
  const onSize = useCallback((w: number, h: number) => setSize([w, h]), []);
  useEffect(() => { if (p && !view && size[0] > 0) setView(fitMine(p, size[0], size[1])); }, [p, view, size]);
  if (!character) return note('Import your character on the Character page to see its passive tree.');
  if (!ct) return note('Import your character again to see its passive tree.');
  if (tree === 'loading') return note('Loading the passive tree\u2026');
  if (tree === 'missing' || !p) return note('The passive tree data is not here yet. It comes with the next game data update.');
  const [w, h] = size;
  const cls = tree.classes[ct.classId];
  const ascName = cls?.asc.find((a) => a.id === ct.ascendancy)?.name ?? ct.ascendancy;
  let asc = 0;
  for (const id of p.alloc) if (p.nodes.get(id)?.asc) asc++;
  const ver = versionNote(tree.patch, ct.version);
  const zoom = (k: 'in' | 'out' | 'mine' | 'all' | 'path') => {
    if (!w) return;
    if (k === 'mine') setView(fitMine(p, w, h));
    else if (k === 'all') setView(fitAll(p, w, h));
    else if (k === 'path') setView(zoomToPath(p, w, h));
    else if (view) setView(zoomAbout(view, k === 'in' ? BUTTON_STEP : 1 / BUTTON_STEP, w / 2, h / 2));
  };
  const jump = () => {
    const first = hitList[0];
    const v = first !== undefined && w ? zoomToNode(p, w, h, first, view) : null;
    if (v && first !== undefined) { setView(v); setSel(first); }
  };
  const shown = hover ?? sel;
  const n = shown !== null ? p.nodes.get(shown) : undefined;
  const on = n ? p.alloc.has(n.id) : false;
  const socket = n?.k === 'j' && on ? (ct.sockets.some(([id, item]) => id === n.id && item > 0) ? 'Socket used' : 'Socket empty') : null;
  return (
    <div className="def tree-b">
      <div className="tree-head">
        <h2>Passive tree</h2>
        <p className="def-sub">{ascName} ({cls?.name ?? 'unknown class'}), level {character.level} · {p.alloc.size} points: {p.alloc.size - asc - p.missing.length} on the tree, {asc} ascendancy · Tree data: patch {tree.patch}, from GGG's official export</p>
        {ver.level === 'mismatch' ? <p className="tree-warn">{ver.text}</p> : null}
        {p.missing.length > 0 ? <p className="tree-warn">Not on this tree: {p.missing.length} allocated node{p.missing.length === 1 ? '' : 's'} (ids {p.missing.slice(0, 12).join(', ')}{p.missing.length > 12 ? ', \u2026' : ''}).</p> : null}
      </div>
      <section className="card tree-card">
        <TreeMap tree={tree} p={p} imgs={imgs} view={view} onView={setView} hits={hits} selected={sel} onPick={setSel} onHover={setHover} onSize={onSize}>
          <div className="tree-over">
            <div className="tree-tools">
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') jump(); }} placeholder="Search nodes, e.g. armour" aria-label="Search the passive tree" />
              {q.trim().length >= 2 ? <span className="tree-count" aria-live="polite">{hits.size} found</span> : null}
              <div className="seg small" role="group" aria-label="Zoom">
                <button type="button" className="seg-btn" onClick={() => zoom('in')} aria-label="Zoom in">+</button>
                <button type="button" className="seg-btn" onClick={() => zoom('out')} aria-label="Zoom out">{'\u2212'}</button>
                <button type="button" className="seg-btn" onClick={() => zoom('mine')}>My tree</button>
                <button type="button" className="seg-btn" onClick={() => zoom('all')}>Whole tree</button>
                <button type="button" className="seg-btn" onClick={() => zoom('path')}>Zoom to my path</button>
              </div>
            </div>
          </div>
          <div className="tree-chips"><span className="cf cf-derived">From Path of Building</span><span className="cf cf-community-tested">{ascName}: {asc} points</span></div>
          {n && view ? (
            <div className="tree-tip float" style={{ left: Math.round(n.x * view.s + view.x + 22), top: Math.round(n.y * view.s + view.y - 20) }}>
              <b>{nameOf(n, p)}</b>
              <small>{kindName(n.k)}{n.asc ? ', ascendancy' : ''} · {on ? 'allocated' : 'not allocated'}{socket ? ` · ${socket}` : ''}</small>
              {statsOf(n, p).length ? <ul>{statsOf(n, p).map((s) => <li key={s}>{s}</li>)}</ul> : null}
            </div>
          ) : null}
        </TreeMap>
        <p className="tree-legend"><span className="lg on" /> allocated <span className="lg" /> not allocated <span className="lg hit" /> search match <span className="lg asc" /> {ascName}, in the centre</p>
      </section>
    </div>
  );
}
