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
import { RESULT_LIMIT, attributeLine, keyView, resultRows, treeInWords } from './treeWords';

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

export function TreeBody({ character, tree, imgs, initialQuery = '' }: { character: Character | null; tree: TreeLoad; imgs: TreeImages; initialQuery?: string }) {
  const ct = character?.tree;
  const p = useMemo(() => (typeof tree === 'object' && ct ? prepTree(tree, ct) : null), [tree, ct]);
  const [q, setQ] = useState(initialQuery);
  const [mine, setMine] = useState(false);
  const [view, setView] = useState<View | null>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const [sel, setSel] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const hitList = useMemo(() => (p ? searchTree(p, q, mine) : []), [p, q, mine]);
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
  const go = (id: number) => {
    const v = w ? zoomToNode(p, w, h, id, view) : null;
    if (v) { setView(v); setSel(id); }
  };
  const onKey = (key: string): boolean => {
    if (key === 'Escape') { if (sel === null) return false; setSel(null); return true; }
    const v = view && w ? keyView(p, view, key, w, h) : null;
    if (!v) return false;
    setView(v);
    return true;
  };
  const rows = q.trim().length >= 2 ? resultRows(p, hitList) : [];
  const words = treeInWords(p);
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
        <TreeMap tree={tree} p={p} imgs={imgs} view={view} onView={setView} hits={hits} selected={sel} onPick={setSel} onHover={setHover} onSize={onSize} onKey={onKey}>
          <div className="tree-over">
            <div className="tree-tools">
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') jump(); }} placeholder="Search nodes, e.g. armour" aria-label="Search the passive tree" />
              <label className="tree-mine"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Mine only</label>
              {q.trim().length >= 2 ? <span className="tree-count" aria-live="polite">{hits.size} found</span> : null}
              <div className="seg small" role="group" aria-label="Zoom">
                <button type="button" className="seg-btn" onClick={() => zoom('in')} aria-label="Zoom in">+</button>
                <button type="button" className="seg-btn" onClick={() => zoom('out')} aria-label="Zoom out">{'\u2212'}</button>
                <button type="button" className="seg-btn" onClick={() => zoom('mine')}>My tree</button>
                <button type="button" className="seg-btn" onClick={() => zoom('all')}>Whole tree</button>
                <button type="button" className="seg-btn" onClick={() => zoom('path')}>Zoom to my path</button>
              </div>
              {rows.length > 0 ? (
                <ul className="tree-results" aria-label="Search results">
                  {rows.map((r) => <li key={r.id}><button type="button" onClick={() => go(r.id)}>{r.on ? '\u25CF ' : '\u25CB '}{r.name} <small>{r.kind}</small></button></li>)}
                  {hitList.length > RESULT_LIMIT ? <li className="tree-more">{hitList.length - RESULT_LIMIT} more on the map</li> : null}
                </ul>
              ) : null}
              <div hidden>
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
        <details className="tree-words">
          <summary>Your tree in words</summary>
          <div className="tree-cols">
            {words.map((g) => (
              <div className="tree-list" key={g.key}>
                <h4>{g.key === 'asc' ? ascName : g.title} <small>{g.ids.length}</small></h4>
                <ul>{g.ids.map((id) => <li key={id}><button type="button" className={id === sel ? 'on' : undefined} onClick={() => go(id)}>{nameOf(p.nodes.get(id)!, p)}</button></li>)}</ul>
              </div>
            ))}
          </div>
          <p className="tree-note">{attributeLine(p)}Click a name to find it on the map. Small passives are on the map only.</p>
        </details>
        <p className="tree-legend">Keyboard: click the map, then the arrow keys move, + and - zoom, 0 shows My tree, Esc closes the card.</p>
        <p className="tree-legend"><span className="lg on" /> allocated <span className="lg" /> not allocated <span className="lg hit" /> search match <span className="lg asc" /> {ascName}, in the centre</p>
      </section>
      <NodeAdvisorCard character={character} tree={tree} onFocus={go} />
    </div>
  );
}

// P11b: the Node Advisor card under the map (imports are hoisted, so this one sits beside the only place that draws it).
import NodeAdvisorCard from './NodeAdvisorCard';
